import { describe, expect, test } from "vitest";

import {
  compareToBaseline,
  countFindings,
} from "./check-tenant-scope-counts.ts";
import {
  findReads,
  isGuardedPath,
  tenantTables,
} from "./check-tenant-scope.ts";

const TABLES = new Set(["clients", "campaign_pulse_snapshots"]);

describe("check-tenant-scope", () => {
  test("finds tables whose Row has a tenant_id", () => {
    const types = [
      "      clients: {",
      "        Row: {",
      "          id: string",
      "          tenant_id: string",
      "        }",
      "      }",
      "      tenants: {",
      "        Row: {",
      "          id: string",
      "        }",
      "      }",
    ].join("\n");

    expect([...tenantTables(types)]).toEqual(["clients"]);
  });

  test("reads edge code, not tests, fixtures or generated types", () => {
    expect(isGuardedPath("supabase/functions/run-ai-agent/index.ts")).toBe(
      true,
    );
    expect(isGuardedPath("supabase/functions/run-ai-agent/x.test.ts")).toBe(
      false,
    );
    expect(isGuardedPath("supabase/functions/_shared/database.types.ts")).toBe(
      false,
    );
    expect(isGuardedPath("src/pages/Clients.tsx")).toBe(false);
  });

  test("flags an unscoped read and a tenant list, as in the Carmen pulse leak", () => {
    const source = [
      'const a = await supabase.from("clients").select("id, name");',
      "const b = await supabase",
      '  .from("campaign_pulse_snapshots")',
      '  .select("*")',
      '  .in("tenant_id", accessibleTenantIds);',
    ].join("\n");

    expect(findReads("f.ts", source, TABLES)).toEqual([
      { path: "f.ts", line: 1, table: "clients", kind: "unscoped" },
      {
        path: "f.ts",
        line: 3,
        table: "campaign_pulse_snapshots",
        kind: "tenantList",
      },
    ]);
  });

  test("passes a read filtered by one tenant, a write, another table, or a read with a reason", () => {
    const source = [
      'await supabase.from("clients").select("id").eq("tenant_id", tenantId);',
      'await supabase.from("clients").insert({ name }).select("id");',
      'await supabase.from("tenants").select("id");',
      "// tenant-scope: the webhook's page id identifies one client.",
      'await supabase.from("clients").select("id").eq("fb_page_id", pageId);',
    ].join("\n");

    expect(findReads("f.ts", source, TABLES)).toEqual([]);
  });

  test("fails only when a file has more reads of a kind than its baseline", () => {
    const findings = findReads(
      "f.ts",
      [
        'await supabase.from("clients").select("id");',
        'await supabase.from("clients").select("name");',
      ].join("\n"),
      TABLES,
    );
    const counts = countFindings(findings);

    expect(
      compareToBaseline(
        counts,
        { "f.ts": { unscoped: 2, tenantList: 0 } },
        findings,
      ),
    ).toEqual([]);
    expect(
      compareToBaseline(
        counts,
        { "f.ts": { unscoped: 1, tenantList: 0 } },
        findings,
      ),
    ).toEqual([
      "f.ts: 2 reads of a tenant table without a tenant_id filter, baseline 1:\n    f.ts:1 (clients)\n    f.ts:2 (clients)",
    ]);
  });
});
