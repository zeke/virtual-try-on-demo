import { Hono } from "hono";
import Replicate from "replicate";

const app = new Hono<{ Bindings: Env }>();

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

async function getGenerationCount(r2: R2Bucket): Promise<number> {
  const list = await r2.list({ prefix: "shares/" });
  // Each share has 4 objects: person.jpg, outfit.jpg, result.jpg, metadata.json
  // So divide by 4 to get the number of generations
  return Math.floor(list.objects.length / 4);
}

async function hasReachedLimit(r2: R2Bucket): Promise<boolean> {
  const count = await getGenerationCount(r2);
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

app.get("/api/generation-count", async (c) => {
  try {
    const count = await getGenerationCount(c.env.R2);
    const limitReached = await hasReachedLimit(c.env.R2);
    return c.json({ count, limit: GENERATION_LIMIT, limitReached });
  } catch (err: unknown) {
    console.error("Generation count error:", err);
    return c.json({ error: "Failed to get generation count" }, 500);
  }
});

app.post("/api/ai/tryon/seedream", async (c) => {
  try {
    const { image_input, userApiKey } = await c.req.json();

    // Check if we've reached the limit and user hasn't provided their own API key
    const limitReached = await hasReachedLimit(c.env.R2);
    if (limitReached && !userApiKey) {
      return c.json(
        {
          error: "Generation limit reached. Please provide your own Replicate API key to continue.",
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
    const response = { output: outputUrl };
    return c.json(response);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    const errorWithResponse = err as { response?: { status?: number; statusText?: string; url?: string } };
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
    console.log("seedream error response:", response);
    return c.json(response, isBadRequest ? 400 : 500);
  }
});

app.post("/api/share", async (c) => {
  try {
    const body = await c.req.json();
    const { modelKey, modelTitle, resultUrl, personImage, outfitImage } = body;

    if (!modelKey || !resultUrl || !personImage || !outfitImage) {
      return c.json({ error: "Missing required fields" }, 400);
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
      modelKey,
      modelTitle,
      resultUrl,
      createdAt: new Date().toISOString(),
    };
    await r2.put(`shares/${shareId}/metadata.json`, JSON.stringify(metadata), {
      httpMetadata: { contentType: "application/json" },
    });

    const shareUrl = `${new URL(c.req.url).origin}/share/${shareId}`;
    return c.json({ shareId, shareUrl });
  } catch (err: unknown) {
    console.error("Share error:", err);
    const message = err instanceof Error ? err.message : "Failed to create share";
    return c.json({ error: message }, 500);
  }
});

app.get("/api/share/:id", async (c) => {
  try {
    const shareId = c.req.param("id");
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
});

app.get("/api/share/:id/image/:type", async (c) => {
  try {
    const shareId = c.req.param("id");
    const type = c.req.param("type");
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

export default app;
