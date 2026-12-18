// Seeded worlds for index.characterization.test.ts: the due schedules, their
// shares, the tenant's report lines and what each outside call answers.
// deno-lint-ignore-file no-explicit-any
/* eslint-disable @typescript-eslint/no-explicit-any, func-style */
import { seededRandom } from "../_shared/fb-insights/seeded-random.test-fixture.ts";
import { reportSender } from "../_shared/report-sender/fixture.ts";

type Pick = <T>(l: ReadonlyArray<T>) => T;
const TENANT = "t1";
const TARGETS = ["tbl-1", "tbl-2", "dash-1", null];

/** One due schedule row with its client. */
function schedule(pick: Pick, chance: (p: number) => boolean, i: number) {
  const target = pick(TARGETS);
  return {
    id: `s${i}`,
    tenant_id: TENANT,
    client_id: `c${i}`,
    created_by: chance(0.85) ? "u1" : null,
    target_type: target?.startsWith("dash") ? "dashboard" : "table",
    table_id: target?.startsWith("tbl") ? target : null,
    dashboard_id: target?.startsWith("dash") ? target : null,
    channels: pick([["whatsapp"], ["email"], ["whatsapp", "email"], [], null]),
    message: pick([null, "", "  שלום  ", "<b>דוח</b> & 'x'"]),
    email_subject: pick([null, "נושא"]),
    email_recipients: pick([null, [], ["a@x.co"]]),
    whatsapp_integration_id: pick([null, "wa-1", "wa-9"]),
    whatsapp_group_id: pick([null, "g-own"]),
    phone: pick([null, "0501111111"]),
    clients: chance(0.8)
      ? {
          name: pick([null, "לקוח"]),
          phone: pick([null, "0502222222"]),
          email: pick([null, "c@x.co"]),
          whatsapp_group_id: pick([null, "g-client"]),
        }
      : null,
  };
}

/** The report lines list_report_whatsapp_senders returns. */
function senders(pick: Pick, chance: (p: number) => boolean) {
  const out: Array<any> = [];
  for (const id of ["wa-1", "wa-2"]) {
    if (chance(0.6)) {
      out.push(
        reportSender(id, {
          integration_type: pick(["green_api", "manus_wa"]),
          owner_user_id: pick([null, "u1", "u2"]),
          org_wide: chance(0.7),
          ready: chance(0.85),
        }),
      );
    }
  }
  return out;
}

/** Everything one seed's run meets. */
export function workerWorld(seed: number) {
  const random = seededRandom(seed * 2654435761);
  const pick: Pick = (l) => l[Math.floor(random() * l.length)];
  const chance = (p: number) => random() < p;
  const due = Array.from({ length: Math.floor(random() * 4) }, (_, i) =>
    schedule(pick, chance, i),
  );
  const shares: Record<string, Array<any>> = {};
  for (const t of ["tbl-1", "tbl-2", "dash-1"]) {
    shares[t] = chance(0.5)
      ? [{ share_token: `tok-${t}`, is_active: chance(0.6) }]
      : [];
  }
  return {
    auth: pick([
      "Bearer svc",
      "Bearer svc",
      "Bearer worker",
      "Bearer nope",
      null,
    ]),
    env: {
      REPORT_WORKER_SECRET: chance(0.8) ? "worker" : null,
      RESEND_API_KEY: chance(0.8) ? "re-key" : null,
      RESEND_FROM_NAME: chance(0.3) ? "דוחות" : null,
    },
    due,
    selectFails: chance(0.05),
    unclaimed: due.filter(() => chance(0.1)).map((s) => s.id),
    shares,
    shareFails: chance(0.15) ? pick(["GET", "PATCH", "POST"]) : null,
    senders: senders(pick, chance),
    sendersFail: chance(0.05),
    tenantDefault: pick([null, null, "wa-1", "wa-2"]),
    functionReply: pick([
      { s: 200, t: "{}" },
      { s: 202, t: "{}" },
      { s: 500, t: "" },
      { s: 400, t: "bad group" },
    ]),
    resendReply: pick([
      { s: 200, t: "{}" },
      { s: 422, t: "invalid to" },
    ]),
  };
}

export type WorkerWorld = ReturnType<typeof workerWorld>;
