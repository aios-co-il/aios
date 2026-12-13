// Seeded requests for the trigger-automation handler characterization: who
// calls (service role, member, outsider, super admin, no session), which path
// (one automation by id, a trigger type, task and client notifications, CORS),
// the safety guards, and the automations and flows the world holds.
import {
  picker,
  seededRandom,
} from "../_shared/fb-insights/seeded-random.test-fixture.ts";
import {
  automation,
  payload,
  TRIGGERS,
} from "./handler-payload.test-fixture.ts";
import { flowSteps } from "./handler-steps.test-fixture.ts";
import { automationLoopKey } from "./status-fanout.ts";

export const NOW = Date.UTC(2026, 11, 9, 10, 30); // Wednesday, no Shabbat hold
export const TENANT = "11111111-1111-4111-8111-111111111111";

export type Auth =
  "service" | "member" | "outsider" | "admin" | "anon" | "none";

export interface Scenario {
  seed: number;
  method: string;
  auth: Auth;
  body: Record<string, unknown>;
  automations: Array<Record<string, unknown>>;
  steps: Array<Record<string, unknown>>;
}

/** Scenario `seed`: its request and the automations and flow steps the world holds. */
export function scenario(seed: number): Scenario {
  const p = picker(seededRandom(seed * 7919 + 13));
  const auth = p.pick<Auth>([
    "service",
    "service",
    "service",
    "service",
    "service",
    "member",
    "outsider",
    "admin",
    "anon",
    "none",
  ]);
  const path = p.pick([
    "direct",
    "direct",
    "direct",
    "direct",
    "generic",
    "generic",
    "task",
    "client",
    "options",
  ]);
  const triggerType = p.pick(TRIGGERS);
  const data = payload(p);
  const count = path === "direct" ? 1 : p.pick([0, 1, 1, 2]);
  const automations = Array.from({ length: count }, (_, i) =>
    automation(p, `auto-${i + 1}`, triggerType),
  );
  const steps = automations.flatMap((a) =>
    a.is_flow ? flowSteps(p, a.id, triggerType) : [],
  );
  const body: Record<string, unknown> =
    path === "direct"
      ? {
          automationId: p.chance(0.9) ? "auto-1" : "auto-missing",
          payload: data,
          trigger_type: p.pick([triggerType, undefined]),
        }
      : path === "task"
        ? {
            trigger_type: p.pick(["task_assigned", "task_overdue"]),
            tenant_id: TENANT,
            data: { task_id: "task-1", ...data },
          }
        : path === "client"
          ? {
              trigger_type: "client_follow_up_reminder",
              tenant_id: TENANT,
              data: { client_id: "client-1" },
            }
          : {
              trigger_type: triggerType,
              tenant_id: p.pick([TENANT, undefined]),
              data,
              source: p.pick(["crm", "flow", undefined]),
            };
  if (p.chance(0.1)) {
    body._execution_depth = p.pick([3, 10]);
  }
  if (p.chance(0.1)) {
    const d = (body.data ?? {}) as Record<string, unknown>;
    const entity = String(
      d.lead_id || d.entity_id || d.group_id || d.client_id || "no-entity",
    );
    body._execution_chain = [automationLoopKey(body, entity)];
  }
  if (path === "direct" && p.chance(0.1)) {
    body._resume_delay_step_id = "auto-1-s1";
    body.tenant_id = TENANT;
  }
  return {
    seed,
    method: path === "options" ? "OPTIONS" : "POST",
    auth,
    body,
    automations,
    steps,
  };
}
