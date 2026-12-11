import { z } from "zod";
import { api, body, rateLimit } from "@/lib/api";
import { eventTextSchema } from "@/lib/reset/schema";
import { precheck } from "@/lib/safety/precheck";

export const POST = api(async (request) => {
  await rateLimit(request, "safety", 30);
  const { text } = await body(request, z.object({ text: eventTextSchema }));
  return Response.json(precheck(text));
});
