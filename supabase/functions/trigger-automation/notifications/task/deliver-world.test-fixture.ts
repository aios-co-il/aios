// The world deliver.ts's characterization test runs in: a fake client whose
// every query answer is drawn from the case's seed, logging each query.
import { pick } from "./deliver-cases.test-fixture.ts";

type Op = [string, ...Array<unknown>];

function called(ops: Array<Op>, name: string, ...args: Array<unknown>) {
  return ops.some(
    (op) => op[0] === name && args.every((a, i) => op[i + 1] === a),
  );
}

function answer(r: () => number, table: string, ops: Array<Op>): unknown {
  if (r() < 0.04) {
    return { data: null, error: { message: `${table} failed` } };
  }
  if (table === "task_notification_deliveries") {
    if (called(ops, "delete")) {
      return { error: null };
    }
    return pick(r, [
      { error: null },
      { error: null },
      { error: { code: "23505" } },
    ]);
  }
  if (
    table === "automation_flow_steps" &&
    called(ops, "eq", "step_type", "trigger")
  ) {
    return {
      data: pick(r, [
        [],
        [{ automation_id: "auto-1", configuration: {} }],
        [
          {
            automation_id: "auto-2",
            configuration: { carmen_scope_mode: "groups" },
          },
          {
            automation_id: "auto-1",
            configuration: { carmen_integration_id: "int-9" },
          },
        ],
      ]),
    };
  }
  if (table === "automation_flow_steps" && called(ops, "maybeSingle")) {
    return {
      data: pick(r, [
        null,
        { configuration: { green_api_integration_id: "int-1" } },
      ]),
    };
  }
  if (table === "automation_flow_steps") {
    return {
      data: pick(r, [
        [],
        [
          {
            action_type: "send_green_api_message",
            configuration: { green_api_integration_id: "int-1" },
          },
        ],
        [{ action_type: "send_manus_message", configuration: {} }],
        [
          {
            action_type: "send_meta_whatsapp_message",
            configuration: { meta_whatsapp_integration_id: "m-1" },
          },
        ],
      ]),
    };
  }
  if (table === "automations") {
    return {
      data: pick(r, [
        [],
        [{ id: "auto-1" }],
        [{ id: "auto-1" }, { id: "auto-2" }],
      ]),
    };
  }
  if (table === "tenant_integrations" && called(ops, "maybeSingle")) {
    return { data: pick(r, [null, { id: "manus-1" }]) };
  }
  if (table === "tenant_integrations") {
    return {
      data: pick(r, [
        [],
        [
          {
            id: "int-1",
            user_id: "u-1",
            integration_type: "green_api",
            settings: {},
          },
        ],
        [
          {
            id: "int-2",
            user_id: "u-2",
            integration_type: "manuswa",
            settings: { connection_role: "secondary" },
          },
        ],
        [{ id: "int-3", user_id: null, integration_type: "green_api" }],
      ]),
    };
  }
  if (table === "tenants") {
    return { data: pick(r, [null, { slug: "dmm" }, { slug: "mc" }]) };
  }
  return { data: null };
}

/** A client that logs every query and answers it from the seed. */
export function fakeClient(r: () => number, log: Array<unknown>) {
  return {
    from(table: string) {
      const ops: Array<Op> = [];
      const chain: unknown = new Proxy(
        {},
        {
          get(_t, prop) {
            if (prop === "then") {
              const result = answer(r, table, ops);
              log.push(["from", table, ops, result]);
              return (resolve: (v: unknown) => void) => resolve(result);
            }
            return (...args: Array<unknown>) => {
              ops.push([String(prop), ...args]);
              return chain;
            };
          },
        },
      );
      return chain;
    },
  };
}
