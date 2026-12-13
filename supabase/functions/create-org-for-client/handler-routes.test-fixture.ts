// The database and APIs a seeded create-org-for-client request meets, for
// handler-scenarios.test-fixture.ts. Draws from the scenario's random stream
// in a fixed order, so a scenario's seed fixes its answers.
import {
  type Call,
  external,
  rest,
  type Route,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { failsWith, shareRoutes } from "./share-routes.test-fixture.ts";

export function orgRoutes(rnd: () => number): Array<Route> {
  const role = rnd();
  const roles =
    role < 0.3
      ? [{ role: "super_admin", tenant_id: null }]
      : role < 0.8
        ? [{ role: rnd() < 0.5 ? "owner" : "agency_owner", tenant_id: "SRC" }]
        : [{ role: "owner", tenant_id: "OTHER" }];
  const orgType = ["root", "organization", "sub_organization", null][
    Math.floor(rnd() * 4)
  ];
  const clashes = Math.floor(rnd() * 3);
  let slugReads = 0;
  const contacts = [
    [
      {
        contact_name: "Dana",
        email: "dana@c.co",
        phone: "050",
        is_primary: true,
      },
    ],
    [{ contact_name: "Noa", email: null, phone: "052", is_primary: false }],
    [],
  ][Math.floor(rnd() * 3)];
  const clientEmail = rnd() < 0.5 ? "client@c.co" : null;
  const authFails = rnd() < 0.05;

  return [
    external(
      "/auth/v1/user",
      authFails
        ? new Status(401, { msg: "bad jwt" })
        : { id: "U1", aud: "authenticated", role: "authenticated" },
    ),
    rest("GET", "user_roles", roles),
    rest(
      "GET",
      "clients",
      rnd() < 0.92
        ? [
            {
              id: "C1",
              name: rnd() < 0.8 ? "Acme Dental" : "",
              contact_name: "Ron",
              contact_email: clientEmail,
              email: null,
              tenant_id: "SRC",
              agency_id: "AG0",
              created_at: "x",
              updated_at: "y",
              status: "active",
            },
          ]
        : [],
    ),
    rest("GET", "tenants", (call: Call) =>
      call.url.includes("slug=")
        ? slugReads++ < clashes
          ? [{ id: "TAKEN" }]
          : []
        : orgType
          ? [{ org_type: orgType, parent_tenant_id: null }]
          : [],
    ),
    rest("GET", "client_contacts", contacts),
    rest(
      "POST",
      "tenants",
      failsWith(rnd, 0.06, "tenant insert") ?? [
        { id: "NEW", name: "Acme Dental" },
      ],
    ),
    rest(
      "POST",
      "rpc/copy_tenant_template",
      failsWith(rnd, 0.3, "tpl") ?? null,
    ),
    rest(
      "POST",
      "rpc/initialize_tenant_menu_items",
      failsWith(rnd, 0.2, "menu") ?? null,
    ),
    rest(
      "POST",
      "rpc/initialize_default_custom_fields",
      failsWith(rnd, 0.2, "fields") ?? null,
    ),
    rest(
      "POST",
      "rpc/initialize_tenant_terminology",
      failsWith(rnd, 0.2, "terms") ?? null,
    ),
    rest("GET", "profiles", rnd() < 0.5 ? [{ id: "PROF1" }] : []),
    rest(
      "POST",
      "agencies",
      failsWith(rnd, 0.15, "agency") ?? [{ id: "AG-NEW" }],
    ),
    rest(
      "POST",
      "clients",
      failsWith(rnd, 0.15, "client") ?? [{ id: "C-NEW" }],
    ),
    rest("POST", "client_contacts", failsWith(rnd, 0.2, "contacts") ?? []),
    ...shareRoutes(rnd),
  ];
}
