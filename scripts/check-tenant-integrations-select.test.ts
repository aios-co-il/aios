import { expect, test } from "vitest";
import {
  findMatchingParen,
  findViolations,
  selectArgAfterFrom,
} from "./check-tenant-integrations-select.ts";

test("findMatchingParen skips strings and nested calls", () => {
  const code = '.select("a,(b)", fn(x))';
  const open = code.indexOf("(");
  expect(findMatchingParen(code, open)).toBe(code.length - 1);
});

test("selectArgAfterFrom walks past eq before select", () => {
  const code = `supabase.from("tenant_integrations").eq("id", x).select("*")`;
  const fromIdx = code.indexOf('.from("tenant_integrations")');
  expect(selectArgAfterFrom(code, fromIdx)?.arg).toBe('"*"');
});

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

test("allows public column list on tenant_integrations", () => {
  const code = `
    supabase.from("tenant_integrations").select(TENANT_INTEGRATION_PUBLIC_COLUMNS);
  `;
  expect(findViolations(code, "z.ts")).toEqual([]);
});

test("flags TENANT_INTEGRATION_PUBLIC_COLUMNS on another table", () => {
  const code = `
    supabase.from("ahrefs_reports").select(TENANT_INTEGRATION_PUBLIC_COLUMNS);
  `;
  expect(findViolations(code, "w.ts")).toEqual([
    'w.ts:2: TENANT_INTEGRATION_PUBLIC_COLUMNS used with .from("ahrefs_reports")',
  ]);
});
