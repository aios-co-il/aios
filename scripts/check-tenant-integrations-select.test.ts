import { expect, test } from "vitest";
import { findViolations } from "./check-tenant-integrations-select.ts";

test("flags star select on tenant_integrations", () => {
  const code = `
    supabase.from("tenant_integrations").select("*").eq("id", id);
  `;
  expect(findViolations(code, "x.ts")).toEqual([
    "x.ts:2: select must not use '*' on tenant_integrations",
  ]);
});

test("flags api_key in projection", () => {
  const code = `
    await client.from('tenant_integrations').select("id, api_key").maybeSingle();
  `;
  expect(findViolations(code, "y.ts")).toEqual([
    "y.ts:2: select must not include api_key on tenant_integrations",
  ]);
});

test("allows public column list", () => {
  const code = `
    supabase.from("tenant_integrations").select(TENANT_INTEGRATION_PUBLIC_COLUMNS);
  `;
  expect(findViolations(code, "z.ts")).toEqual([]);
});
