import { describe, expect, test } from "vitest";

import { renderModule, tenantTableKeys } from "./gen-tenant-tables.ts";

const TYPES = [
  "  graphql_public: {",
  "    Tables: {",
  "      skipped: {",
  "        Row: {",
  "          tenant_id: string",
  "        }",
  "      }",
  "    }",
  "    Views: {",
  "  public: {",
  "    Tables: {",
  "      clients: {",
  "        Row: {",
  "          agency_id: string",
  "          id: string",
  "          tenant_id: string",
  "        }",
  "      }",
  "      client_updates: {",
  "        Row: {",
  "          client_id: string | null",
  "          tenant_id: string",
  "        }",
  "      }",
  "      tenants: {",
  "        Row: {",
  "          id: string",
  "        }",
  "      }",
  "    }",
  "    Views: {",
].join("\n");

describe("gen-tenant-tables", () => {
  test("lists public tables with tenant_id and their agency and client keys", () => {
    expect([...tenantTableKeys(TYPES)]).toEqual([
      ["clients", { agencyId: true, clientId: false }],
      ["client_updates", { agencyId: false, clientId: true }],
    ]);
  });

  test("renders a sorted module", () => {
    expect(renderModule(tenantTableKeys(TYPES))).toContain(
      "  client_updates: { agencyId: false, clientId: true },\n  clients: { agencyId: true, clientId: false },",
    );
  });
});
