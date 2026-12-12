/** Seeded database and network answers for the characterization test. */
import { pick, rng } from "../testing/seeded.ts";
import type { World } from "./world.test-fixture.ts";

type Row = Record<string, unknown>;

const TENANTS = ["t-1", "t-2"];
const CLIENTS = ["c-1", "c-2", "", null];

/** One seeded world for resolveLeadAlertAutomation and the webhook. */
export function seededWorld(seed: number): World {
  const r = rng(seed);
  const config = (): Row =>
    pick(r, [
      {},
      { client_id: pick(r, CLIENTS) },
      { client_id: "c-1", webhook_secret: "s3cret" },
      { webhook_secret: pick(r, ["s3cret", "", "other"]) },
      null as unknown as Row,
    ]);
  const step = (): Row => ({
    automation_id: pick(r, ["a-1", "a-2", "a-3"]),
    configuration: config(),
  });
  return {
    automation: pick(r, [
      null,
      { id: "a-1", active: true, is_flow: true, tenant_id: pick(r, TENANTS) },
    ]),
    triggerStep: pick(r, [
      null,
      { action_type: "inbound_webhook_lead", configuration: config() },
      { action_type: "other", configuration: config() },
    ]),
    triggerSteps: pick(r, [
      null,
      [],
      [step()],
      [step(), step()],
      [step(), step(), step()],
    ]),
    client: pick(r, [
      null,
      {
        id: "c-1",
        name: "Acme",
        contact_name: pick(r, ["Dana", null]),
        phone: pick(r, ["050-1234567", null, ""]),
        email: pick(r, ["a@x.io", null]),
        whatsapp_group_id: pick(r, ["g@g.us", null]),
      },
    ]),
    contact: pick(r, [
      null,
      {
        phone: pick(r, ["+972521112222", null]),
        email: pick(r, ["p@x.io", null]),
      },
    ]),
    lock: pick(r, [
      { data: true, error: null },
      { data: false, error: null },
      { data: null, error: null },
      { data: false, error: { message: "rpc down" } },
    ]),
    recentRuns: pick(r, [
      null,
      [],
      [
        {
          payload: {
            client_phone: "0501234567",
            lead_name: "Moshe",
            lead_phone: "0529998888",
            lead_email: "m@x.io",
          },
        },
      ],
      [
        { payload: null },
        {
          payload: {
            recipient_phone: "1234567",
            contact_name: " moshe ",
            phone: "+972-52-999-8888",
            email: "M@X.IO",
          },
        },
      ],
    ]),
    receiptError: pick(r, [
      null,
      null,
      { code: "23505" },
      { code: "500", message: "boom" },
    ]),
    trigger: pick(r, [
      { status: 200, body: '{"ok":true}' },
      { status: 200, body: '{"error":"flow off"}' },
      { status: 500, body: '{"error":"down"}' },
      { status: 502, body: "not json" },
      { status: 200, body: "not json" },
    ]),
  };
}
