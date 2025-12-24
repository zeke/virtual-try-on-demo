import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { hc } from "hono/client";
import { type AppType } from "../routes/api.$";

export const fetchGenerationCount = createServerFn({ method: "GET" }).handler(
  async () => {
    const request = getRequest();
    const origin = new URL(request.url).origin;
    const client = hc<AppType>(origin);

    const response = await client.api["generation-count"].$get();

    if (!response.ok) {
      return null;
    }

    return await response.json();
  }
);
