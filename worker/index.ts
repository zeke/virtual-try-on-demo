import { Hono } from "hono";
import Replicate from "replicate";

const app = new Hono<{ Bindings: Env }>();

type TryOnRequestBody = {
  prompt?: string;
  image_input?: string[];
};

async function readTryOnBody(
  c: any
): Promise<{ prompt: string; image_input: string[] }> {
  const body = (await c.req.json().catch(() => ({}))) as TryOnRequestBody;
  const image_input = Array.isArray(body.image_input)
    ? body.image_input.filter((v): v is string => typeof v === "string")
    : [];
  const prompt = typeof body.prompt === "string" ? body.prompt : "";

  if (image_input.length < 2) {
    throw new Error(
      "Expected 'image_input' to be an array with at least 2 images"
    );
  }

  return {
    prompt:
      prompt.trim() ||
      "Virtual try-on. Change only the clothing on the person in image 1 to match the outfit in image 2. Preserve face, identity, pose, body shape, and background. Photorealistic.",
    image_input,
  };
}

app.post("/api/ai/tryon/banana", async (c) => {
  try {
    const { prompt, image_input } = await readTryOnBody(c);

    const ai = new Replicate({
      baseUrl: `https://gateway.ai.cloudflare.com/v1/${c.env.CF_ACCOUNT_ID}/${c.env.CF_AI_GATEWAY_ID}/replicate/`,
      auth: c.env.REPLICATE_API_TOKEN,
    });
    const output = await ai.run("google/nano-banana-pro", {
      input: {
        prompt,
        image_input,
        aspect_ratio: "3:2",
        output_format: "png",
      },
    });

    const outputUrl = await (output as any).url();
    const response = { output: outputUrl };
    return c.json(response);
  } catch (err: any) {
    const message = err instanceof Error ? err.message : "Unknown error";
    const status =
      typeof err?.response?.status === "number" ? err.response.status : 500;
    const isBadRequest = message
      .toLowerCase()
      .includes("expected 'image_input'");
    const debug = err?.response
      ? {
          status: err.response.status,
          statusText: err.response.statusText,
          url: err.response.url,
        }
      : undefined;
    const response = { error: message, debug };
    console.log("banana error response:", response);
    return c.json(response, isBadRequest ? 400 : status);
  }
});

app.post("/api/ai/tryon/gpt", async (c) => {
  try {
    const { prompt, image_input } = await readTryOnBody(c);

    const ai = new Replicate({
      baseUrl: `https://gateway.ai.cloudflare.com/v1/${c.env.CF_ACCOUNT_ID}/${c.env.CF_AI_GATEWAY_ID}/replicate/`,
      auth: c.env.REPLICATE_API_TOKEN,
    });
    const output = await ai.run("openai/gpt-image-1.5", {
      input: {
        prompt,
        input_images: image_input,
        aspect_ratio: "3:2",
        output_format: "png",
      },
    });

    const outputUrl = await (output as any)[0].url();
    const response = { output: outputUrl };
    return c.json(response);
  } catch (err: any) {
    const message = err instanceof Error ? err.message : "Unknown error";
    const status =
      typeof err?.response?.status === "number" ? err.response.status : 500;
    const isBadRequest = message
      .toLowerCase()
      .includes("expected 'image_input'");
    const debug = err?.response
      ? {
          status: err.response.status,
          statusText: err.response.statusText,
          url: err.response.url,
        }
      : undefined;
    const response = { error: message, debug };
    console.log("gpt error response:", response);
    return c.json(response, isBadRequest ? 400 : status);
  }
});

export default app;
