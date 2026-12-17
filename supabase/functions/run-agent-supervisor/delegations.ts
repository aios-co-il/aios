import { z } from "npm:zod@3.25.76";

const delegationSchema = z
  .object({
    agent_id: z
      .string()
      .optional()
      .catch(() => routingDefault(undefined)),
    sub_goal: z
      .string()
      .optional()
      .catch(() => routingDefault(undefined)),
  })
  .catch(() => routingDefault({}));

/** One routing choice from the LLM; fields are validated strings. */
export type Delegation = z.infer<typeof delegationSchema>;

const routingSchema = z
  .object({ delegations: z.array(delegationSchema) })
  .catch(() => routingDefault({ delegations: [] }));

/** The delegations of the routing LLM's JSON answer; [] for invalid JSON or shapes. */
export function parseRoutingDelegations(content: string): Array<Delegation> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    console.warn("[supervisor] ignored invalid routing JSON");
    return [];
  }
  return routingSchema.parse(parsed).delegations;
}

/** Record discarded routing fields without including model output in logs. */
function routingDefault<Value>(value: Value): Value {
  console.warn("[supervisor] ignored malformed routing fields");
  return value;
}
