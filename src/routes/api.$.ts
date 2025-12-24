import { Hono } from "hono";
import Replicate from "replicate";
import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { validateDataUrl, sanitizeString, validateShareId } from "../utils/validation";

const app = new Hono<{ Bindings: Cloudflare.Env }>().basePath("/");

const GENERATION_LIMIT = 75;

type ShareMetadata = {
  modelKey: string;
  modelTitle: string;
  resultUrl: string;
  createdAt: string;
};

function generateShareId(): string {
  return crypto.randomUUID().split("-")[0];
}

async function getGenerationCount(kv: KVNamespace): Promise<number> {
  const count = await kv.get("generation_count");
  return count ? parseInt(count, 10) : 0;
}

async function incrementGenerationCount(kv: KVNamespace): Promise<number> {
  const count = await getGenerationCount(kv);
  const newCount = count + 1;
  await kv.put("generation_count", newCount.toString());
  return newCount;
}

async function hasReachedLimit(kv: KVNamespace): Promise<boolean> {
  const count = await getGenerationCount(kv);
  return count >= GENERATION_LIMIT;
}

async function dataUrlToBuffer(dataUrl: string): Promise<ArrayBuffer> {
  const base64 = dataUrl.split(",")[1];
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const routes = app
  .get("/api/generation-count", async (c) => {
    try {
      const count = await getGenerationCount(c.env.KV);
      const limitReached = await hasReachedLimit(c.env.KV);
      return c.json({ count, limit: GENERATION_LIMIT, limitReached });
    } catch (err: unknown) {
      console.error("Generation count error:", err);
      return c.json({ error: "Failed to get generation count" }, 500);
    }
  })
  .post("/api/ai/tryon/seedream", async (c) => {
    try {
      const { image_input, userApiKey } = await c.req.json();

      // Validate image inputs
      if (!Array.isArray(image_input) || image_input.length !== 2) {
        return c.json({ error: "Expected exactly 2 images" }, 400);
      }

      // Validate each image data URL
      for (let i = 0; i < image_input.length; i++) {
        const validation = validateDataUrl(image_input[i]);
        if (!validation.valid) {
          return c.json({ error: `Image ${i + 1}: ${validation.error}` }, 400);
        }
      }

      // Check if we've reached the limit and user hasn't provided their own API key
      const limitReached = await hasReachedLimit(c.env.KV);
      if (limitReached && !userApiKey) {
        return c.json(
          {
            error:
              "Generation limit reached. Please provide your own Replicate API key to continue.",
            limitReached: true,
          },
          429
        );
      }

      // Use user's API key if provided, otherwise use the default one
      const apiToken = userApiKey || c.env.REPLICATE_API_TOKEN;
      const ai = new Replicate({
        baseUrl: `https://gateway.ai.cloudflare.com/v1/${c.env.CF_ACCOUNT_ID}/${c.env.CF_AI_GATEWAY_ID}/replicate/`,
        auth: apiToken,
      });
      const output = await ai.run("bytedance/seedream-4.5", {
        input: {
          prompt:
            "Change only the clothing on the person in image 1 to match the outfit in image 2. Preserve face, identity, pose, body shape, and background. Photorealistic.",
          image_input,
          aspect_ratio: "3:2",
          output_format: "png",
        },
      });

      const outputUrl = Array.isArray(output)
        ? await (output as { url(): Promise<string> }[])[0].url()
        : await (output as { url(): Promise<string> }).url();
      
      // Increment counter AFTER successful generation (only for shared API key)
      if (!userApiKey) {
        await incrementGenerationCount(c.env.KV);
      }
      
      const response = { output: outputUrl };
      return c.json(response);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unknown error";
      const errorWithResponse = err as {
        response?: { status?: number; statusText?: string; url?: string };
      };
      const isBadRequest = message
        .toLowerCase()
        .includes("expected 'image_input'");
      const debug = errorWithResponse?.response
        ? {
            status: errorWithResponse.response.status,
            statusText: errorWithResponse.response.statusText,
            url: errorWithResponse.response.url,
          }
        : undefined;
      const response = { error: message, debug };
      return c.json(response, isBadRequest ? 400 : 500);
    }
  })
  .post("/api/share", async (c) => {
    try {
      const body = await c.req.json();
      const { modelKey, modelTitle, resultUrl, personImage, outfitImage } =
        body;

      if (!modelKey || !resultUrl || !personImage || !outfitImage) {
        return c.json({ error: "Missing required fields" }, 400);
      }

      // Sanitize string inputs
      const sanitizedModelKey = sanitizeString(modelKey, 50);
      const sanitizedModelTitle = sanitizeString(modelTitle, 100);
      
      // Validate image data URLs
      const personValidation = validateDataUrl(personImage);
      if (!personValidation.valid) {
        return c.json({ error: `Person image: ${personValidation.error}` }, 400);
      }

      const outfitValidation = validateDataUrl(outfitImage);
      if (!outfitValidation.valid) {
        return c.json({ error: `Outfit image: ${outfitValidation.error}` }, 400);
      }

      // Validate result URL is from a trusted source (Replicate)
      if (!resultUrl.startsWith('https://replicate.delivery/')) {
        return c.json({ error: "Invalid result URL" }, 400);
      }

      const shareId = generateShareId();
      const r2 = c.env.R2;

      const personBuffer = await dataUrlToBuffer(personImage);
      await r2.put(`shares/${shareId}/person.jpg`, personBuffer, {
        httpMetadata: { contentType: "image/jpeg" },
      });

      const outfitBuffer = await dataUrlToBuffer(outfitImage);
      await r2.put(`shares/${shareId}/outfit.jpg`, outfitBuffer, {
        httpMetadata: { contentType: "image/jpeg" },
      });

      const resultResponse = await fetch(resultUrl);
      const resultBuffer = await resultResponse.arrayBuffer();
      await r2.put(`shares/${shareId}/result.jpg`, resultBuffer, {
        httpMetadata: { contentType: "image/jpeg" },
      });

      const metadata: ShareMetadata = {
        modelKey: sanitizedModelKey,
        modelTitle: sanitizedModelTitle,
        resultUrl,
        createdAt: new Date().toISOString(),
      };
      await r2.put(
        `shares/${shareId}/metadata.json`,
        JSON.stringify(metadata),
        {
          httpMetadata: { contentType: "application/json" },
        }
      );

      const shareUrl = `${new URL(c.req.url).origin}/share/${shareId}`;
      return c.json({ shareId, shareUrl });
    } catch (err: unknown) {
      console.error("Share error:", err);
      const message =
        err instanceof Error ? err.message : "Failed to create share";
      return c.json({ error: message }, 500);
    }
  })
  .get("/api/share/:id", async (c) => {
    try {
      const shareId = c.req.param("id");
      
      // Validate share ID format
      if (!validateShareId(shareId)) {
        return c.json({ error: "Invalid share ID format" }, 400);
      }
      
      const r2 = c.env.R2;

      const metadataObj = await r2.get(`shares/${shareId}/metadata.json`);
      if (!metadataObj) {
        return c.json({ error: "Share not found" }, 404);
      }

      const metadata = JSON.parse(await metadataObj.text()) as ShareMetadata;
      const origin = new URL(c.req.url).origin;

      return c.json({
        ...metadata,
        personImageUrl: `${origin}/api/share/${shareId}/image/person`,
        outfitImageUrl: `${origin}/api/share/${shareId}/image/outfit`,
        resultImageUrl: `${origin}/api/share/${shareId}/image/result`,
      });
    } catch (err: unknown) {
      console.error("Get share error:", err);
      return c.json({ error: "Failed to retrieve share" }, 500);
    }
  })
  .get("/api/share/:id/image/:type", async (c) => {
    try {
      const shareId = c.req.param("id");
      const type = c.req.param("type");
      
      // Validate share ID format
      if (!validateShareId(shareId)) {
        return c.json({ error: "Invalid share ID format" }, 400);
      }
      
      const r2 = c.env.R2;

      if (!["person", "outfit", "result"].includes(type)) {
        return c.json({ error: "Invalid image type" }, 400);
      }

      const imageObj = await r2.get(`shares/${shareId}/${type}.jpg`);
      if (!imageObj) {
        return c.json({ error: "Image not found" }, 404);
      }

      return new Response(imageObj.body, {
        headers: {
          "Content-Type": "image/jpeg",
          "Cache-Control": "public, max-age=31536000",
        },
      });
    } catch (err: unknown) {
      console.error("Get image error:", err);
      return c.json({ error: "Failed to retrieve image" }, 500);
    }
  });

export type AppType = typeof routes;

const honoHandler = ({ request }: { request: Request }) => {
  return app.fetch(request, env);
};

export const Route = createFileRoute("/api/$")({
  server: {
    handlers: {
      GET: honoHandler,
      POST: honoHandler,
      PUT: honoHandler,
      PATCH: honoHandler,
      DELETE: honoHandler,
    },
  },
});
