import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import {
  FORBIDDEN_TENANT_INTEGRATION_CLIENT_COLUMNS,
  TENANT_INTEGRATION_PUBLIC_COLUMNS,
  getClientIntegrationSelect,
  integrationHasCredential,
  isGoogleIntegrationConnected,
  sanitizeIntegrationSettings,
  toClientIntegration,
} from "./tenantIntegrationsClient.ts";

/** Column names in 20261217235000 GRANT SELECT on tenant_integrations. */
function grantedTenantIntegrationSelectColumns(): Set<string> {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  const sql = readFileSync(
    resolve(
      root,
      "supabase/migrations/20261217235000_agencies_clients_rls_qa_followup.sql",
    ),
    "utf8",
  );
  const match = sql.match(
    /GRANT SELECT \(\s*([\s\S]*?)\s*\) ON public\.tenant_integrations TO anon, authenticated/,
  );
  if (!match) {
    throw new Error("tenant_integrations GRANT SELECT block not found");
  }
  return new Set(
    match[1]
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean),
  );
}

test("TENANT_INTEGRATION_PUBLIC_COLUMNS equals migration GRANT SELECT columns", () => {
  const granted = grantedTenantIntegrationSelectColumns();
  const exported = new Set(TENANT_INTEGRATION_PUBLIC_COLUMNS.split(","));
  expect([...exported].sort()).toEqual([...granted].sort());
  expect(getClientIntegrationSelect("google_ads")).toBe(
    TENANT_INTEGRATION_PUBLIC_COLUMNS,
  );
  for (const col of FORBIDDEN_TENANT_INTEGRATION_CLIENT_COLUMNS) {
    expect(exported.has(col)).toBe(false);
  }
});

test("sanitizeIntegrationSettings strips OAuth secrets for Google", () => {
  const sanitized = sanitizeIntegrationSettings(
    {
      google_email: "ads@example.com",
      refresh_token: "secret-refresh",
      access_token: "secret-access",
      connected_at: "2026-01-01T00:00:00Z",
    },
    "google_ads",
  );

  expect(sanitized?.google_email).toBe("ads@example.com");
  expect(sanitized?.refresh_token).toBe(undefined);
  expect(sanitized?.access_token).toBe(undefined);
});

test("sanitizeIntegrationSettings strips api_key from non-Google settings for the browser", () => {
  const sanitized = sanitizeIntegrationSettings(
    { page_name: "My Page", api_token: "make-token", api_key: "secret" },
    "make_api",
  );
  expect(sanitized?.page_name).toBe("My Page");
  expect(sanitized?.api_key).toBe(undefined);
  expect(sanitized?.api_token).toBe(undefined);
});

test("toClientIntegration removes api_key for Google and keeps has_credential", () => {
  const client = toClientIntegration({
    id: "int-1",
    tenant_id: "tenant-1",
    integration_type: "google_analytics",
    is_active: true,
    api_key: "ya29.secret-access-token",
    settings: {
      refresh_token: "1//secret-refresh",
      google_email: "ga@example.com",
    },
  });

  expect(client.has_credential).toBe(true);
  expect(client.api_key).toBe(undefined);
  expect((client.settings as Record<string, unknown>)?.refresh_token).toBe(
    undefined,
  );
  expect((client.settings as Record<string, unknown>)?.google_email).toBe(
    "ga@example.com",
  );
});

test("toClientIntegration never exposes api_key for Facebook integrations", () => {
  const client = toClientIntegration({
    id: "fb-1",
    tenant_id: "tenant-1",
    integration_type: "facebook_lead_ads",
    is_active: true,
    api_key: "EAAB-page-token",
    settings: { page_name: "Demo Page" },
  });

  expect(client.has_credential).toBe(true);
  expect((client as { api_key?: string }).api_key).toBe(undefined);
});

test("integrationHasCredential uses api_token_last_4 when api_key is not selected", () => {
  expect(
    integrationHasCredential({
      id: "x",
      tenant_id: "t",
      integration_type: "green_api",
      is_active: true,
      api_token_last_4: "9x2f",
      settings: { instance_id: "123" },
    }),
  ).toBe(true);
});

test("isGoogleIntegrationConnected requires active + credential", () => {
  expect(
    isGoogleIntegrationConnected({ is_active: true, has_credential: true }),
  ).toBe(true);
  expect(
    isGoogleIntegrationConnected({ is_active: true, has_credential: false }),
  ).toBe(false);
  expect(
    isGoogleIntegrationConnected({ is_active: false, has_credential: true }),
  ).toBe(false);
});
