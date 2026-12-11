import { api, body, rateLimit } from "@/lib/api";
import { generatePlans } from "@/lib/plan/ruleBased";
import { resetInput } from "@/lib/reset/schema";

const planInput = resetInput.pick({ availableMinutes: true, essentials: true, energy: true, originalPlan: true });

export const POST = api(async (request) => {
  await rateLimit(request, "plans", 30);
  const input = await body(request, planInput);
  return Response.json({ options: generatePlans(input) });
});
