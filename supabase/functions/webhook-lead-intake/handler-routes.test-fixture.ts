// The database a seeded webhook-lead-intake request meets, for
// handler-scenarios.test-fixture.ts. Draws from the scenario's random stream
// in a fixed order, so a scenario's seed fixes its answers.
import {
  rest,
  type Call,
  type Route,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

export function intakeRoutes(rnd: () => number): Array<Route> {
  const existing =
    rnd() < 0.6
      ? [
          {
            id: "L-old",
            tenant_id: "T1",
            phone: "0501234567",
            email: rnd() < 0.5 ? "d@a.co" : null,
            contact_name: rnd() < 0.5 ? "Old" : null,
            notes: rnd() < 0.5 ? "call me" : null,
            status: rnd() < 0.5 ? "lost" : "contacted",
            is_archived: rnd() < 0.3,
            archived_at: null,
            stage_id: null,
            client_id: null,
            won_at: null,
            created_at: "2026-01-01T00:00:00Z",
          },
        ]
      : [];
  const routes: Array<Route> = [
    rest("GET", "tenants", rnd() < 0.8 ? [{ id: "T-slug" }] : []),
    rest(
      "GET",
      "agencies",
      rnd() < 0.8
        ? [{ id: "AG-home", tenant_id: "T-ag" }]
        : new Status(406, { message: "no agency" }),
    ),
    rest(
      "GET",
      "clients",
      rnd() < 0.5
        ? [{ id: "C1", name: "Client", phone: "", email: "c@c.co" }]
        : [],
    ),
    rest("GET", "client_contacts", [{ phone: "0507776665", email: null }]),
    rest("GET", "lead_pipeline_stages", [
      {
        tenant_id: "T1",
        stage_key: "new",
        label: "New",
        is_active: true,
        sort_order: 0,
      },
    ]),
    rest("GET", "leads", existing),
    rest(
      "PATCH",
      "leads",
      rnd() < 0.15 ? new Status(400, { message: "bad column" }) : [],
    ),
    rest("POST", "leads", (call: Call) =>
      rnd() < 0.15
        ? new Status(409, { message: "dup", code: "23505" })
        : [{ id: "L-new", status: "new", ...(call.body as object) }],
    ),
    rest("GET", "chat_tags", rnd() < 0.5 ? [{ id: "TAG1" }] : []),
    rest(
      "POST",
      "chat_tags",
      rnd() < 0.8 ? [{ id: "TAG2" }] : new Status(400, { message: "tag" }),
    ),
    rest(
      "POST",
      "chat_contact_tags",
      rnd() < 0.8 ? [] : new Status(400, { message: "apply" }),
    ),
    rest(
      "GET",
      "automations",
      rnd() < 0.5
        ? [{ id: "A1", active: true, is_flow: true, tenant_id: "T1" }]
        : [],
    ),
    rest(
      "GET",
      "automation_flow_steps",
      rnd() < 0.6
        ? [
            {
              automation_id: "A1",
              action_type: "inbound_webhook_lead",
              configuration: {},
            },
          ]
        : [],
    ),
  ];
  return routes;
}
