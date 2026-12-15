// Shared by the kapso-whatsapp-connect tests: a fake Kapso platform and a
// call of the handler as a signed-in member, over a fake Supabase REST API.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { callServedHandler } from "../_shared/client-send/served-handler.ts";
import type { KapsoConnectDeps } from "./contract.ts";
import { handleKapsoConnect } from "./handler.ts";
import type { KapsoPhoneNumber, KapsoPlatform } from "./platform.ts";
import { KapsoApiError } from "./platform-response.ts";

export const TENANT = "11111111-1111-4111-8111-111111111111";
export const USER = "22222222-2222-4222-8222-222222222222";
export const CUSTOMER = "cust-1";

export const NUMBER: KapsoPhoneNumber = {
  phone_number_id: "555",
  customer_id: CUSTOMER,
  business_account_id: "waba-1",
  display_phone_number: "+972 50-000-0000",
  verified_name: "Acme",
  quality_rating: "GREEN",
  is_coexistence: false,
  status: "CONNECTED",
};

type PlatformCalls = Array<{ name: string; args: Array<unknown> }>;

/** The line row the handler writes, as far as these tests read it. */
export type LineWrite = {
  tenant_id: string;
  instance_id: string;
  settings: Record<string, unknown>;
};

/** A Kapso platform that records its calls; `webhookFails` makes webhook creation throw. */
export function fakePlatform(
  numbers: Array<KapsoPhoneNumber>,
  webhookFails = false,
): { platform: KapsoPlatform; calls: PlatformCalls } {
  const calls: PlatformCalls = [];
  const platform: KapsoPlatform = {
    findOrCreateCustomer(...args) {
      calls.push({ name: "findOrCreateCustomer", args });
      return Promise.resolve({ id: CUSTOMER, name: "Acme" });
    },
    createSetupLink(...args) {
      calls.push({ name: "createSetupLink", args });
      return Promise.resolve("https://app.kapso.ai/setup/abc");
    },
    customerPhoneNumbers(...args) {
      calls.push({ name: "customerPhoneNumbers", args });
      return Promise.resolve(numbers);
    },
    createMetaWebhook(...args) {
      calls.push({ name: "createMetaWebhook", args });
      return webhookFails
        ? Promise.reject(new KapsoApiError(422, "invalid"))
        : Promise.resolve("wh-1");
    },
  };
  return { platform, calls };
}

/** Calls the handler as a signed-in user with REST routes answered by `routes`. */
export function connect(
  body: Record<string, unknown>,
  platform: KapsoPlatform,
  routes: Record<string, unknown> = {},
) {
  const request = new Request("http://functions.test/kapso-whatsapp-connect", {
    method: "POST",
    headers: {
      Authorization: "Bearer user-jwt",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ tenant_id: TENANT, ...body }),
  });
  return callServedHandler(
    (served) => handleKapsoConnect(served, testDeps(platform)),
    request,
    {
      "GET /auth/v1/user": { id: USER, aud: "authenticated" },
      "GET /tenant_users": [{ user_id: USER }],
      "POST /rpc/is_super_admin": false,
      "GET /tenants": [{ name: "Acme" }],
      ...routes,
    },
    {},
  );
}

/** The body of the first REST call with this method and path. */
export function bodyOf(
  rest: Array<{ method: string; path: string; body: unknown }>,
  method: string,
  path: string,
): unknown {
  return rest.find((call) => call.method === method && call.path === path)
    ?.body;
}

/**
 * The handler's dependencies, built inside the call: supabase-js keeps the
 * fetch it sees when created, and callServedHandler swaps in its fake fetch
 * for the call only.
 */
function testDeps(platform: KapsoPlatform): KapsoConnectDeps {
  return {
    admin: createClient("http://supabase.test", "service-role-key", {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
    platform,
    webhookSecret: "hook-secret",
    supabaseUrl: "http://supabase.test",
    appUrl: "https://aios.co.il",
  };
}
