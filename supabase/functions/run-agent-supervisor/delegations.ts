import { z } from "npm:zod@3.25.76";

const delegationSchema = z.object({
  agent_id: z.string().uuid(),
  sub_goal: z
    .string()
    .refine((text) => text.trim().length > 0)
    .optional()
    .catch(() => routingDefault(undefined)),
});

const routingSchema = z.object({ delegations: z.array(z.unknown()) });

/** The delegations of the routing LLM's JSON answer; [] for invalid JSON or shapes. */
export function parseRoutingDelegations(content: string) {
  let raw: unknown;

  try {
    raw = JSON.parse(content);
  } catch {
    console.warn("[supervisor] ignored invalid routing JSON");
    return [];
  }

  const parsed = routingSchema.safeParse(raw);

  if (!parsed.success) {
    return routingDefault([]);
  }

  return parsed.data.delegations.flatMap((entry) => {
    const delegation = delegationSchema.safeParse(entry);

    if (!delegation.success) {
      return routingDefault([]);
    }

    return [delegation.data];
  });
}

/** Record discarded routing fields without including model output in logs. */
function routingDefault<Value>(value: Value): Value {
  console.warn("[supervisor] ignored malformed routing fields");
  return value;
}
