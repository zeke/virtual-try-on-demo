import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { hc } from "hono/client";
import { type AppType } from "../routes/api.$";

export const fetchShareData = createServerFn({ method: "GET" })
  .inputValidator((shareId: string) => shareId)
  .handler(async ({ data: shareId }) => {
    const request = getRequest();
    const origin = new URL(request.url).origin;

    const client = hc<AppType>(origin);

    const response = await client.api.share[":id"].$get({
      param: { id: shareId },
    });
    if (!response.ok) {
      return null;
    }
    const sharedData = await response.json();
    return {
      ...sharedData,
      origin,
    };
  });
