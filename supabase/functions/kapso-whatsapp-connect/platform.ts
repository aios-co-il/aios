// Kapso Platform API calls the onboarding needs (docs.kapso.ai, Platform
// API v1): one Kapso customer per AIOS organization, a setup link that runs
// Meta's embedded signup, the numbers the customer connected, and a
// Meta-format webhook per number.

import {
  dataList,
  dataRecord,
  requiredText,
  type KapsoEnvelope,
  phoneNumberOf,
} from "./platform-response.ts";
import { kapsoRequest } from "./request.ts";

const DEFAULT_KAPSO_PLATFORM_URL = "https://api.kapso.ai/platform/v1";

export type KapsoCustomer = { id: string; name: string };

export type KapsoPhoneNumber = {
  phone_number_id: string;
  customer_id: string | null;
  business_account_id: string | null;
  display_phone_number: string | null;
  verified_name: string | null;
  quality_rating: string | null;
  is_coexistence: boolean | null;
  status: string | null;
};

export type KapsoPlatform = {
  findOrCreateCustomer(tenantId: string, name: string): Promise<KapsoCustomer>;
  createSetupLink(
    customerId: string,
    successUrl: string,
    failureUrl: string,
  ): Promise<string>;
  customerPhoneNumbers(customerId: string): Promise<Array<KapsoPhoneNumber>>;
  createMetaWebhook(
    phoneNumberId: string,
    url: string,
    secretKey: string,
  ): Promise<string>;
};

/** A Platform API client with the project's API key. */
export function kapsoPlatform(apiKey: string): KapsoPlatform {
  const base = (
    Deno.env.get("KAPSO_PLATFORM_URL") ?? DEFAULT_KAPSO_PLATFORM_URL
  ).replace(/\/+$/, "");
  function call(path: string, init?: RequestInit): Promise<KapsoEnvelope> {
    return kapsoRequest(`${base}${path}`, apiKey, init);
  }

  return {
    async findOrCreateCustomer(tenantId, name) {
      const found = await call(
        `/customers?external_customer_id=${encodeURIComponent(tenantId)}&per_page=1`,
      );
      const [existing] = dataList(found);
      if (existing) {
        return {
          id: requiredText(existing, "id"),
          name: String(existing.name ?? ""),
        };
      }
      const created = await call("/customers", {
        method: "POST",
        body: JSON.stringify({
          customer: { name, external_customer_id: tenantId },
        }),
      });
      const customer = dataRecord(created);
      return {
        id: requiredText(customer, "id"),
        name: String(customer.name ?? ""),
      };
    },

    async createSetupLink(customerId, successUrl, failureUrl) {
      const created = await call(
        `/customers/${encodeURIComponent(customerId)}/setup_links`,
        {
          method: "POST",
          body: JSON.stringify({
            setup_link: {
              success_redirect_url: successUrl,
              failure_redirect_url: failureUrl,
            },
          }),
        },
      );
      return requiredText(dataRecord(created), "url");
    },

    async customerPhoneNumbers(customerId) {
      const listed = await call(
        `/whatsapp/phone_numbers?customer_id=${encodeURIComponent(customerId)}&per_page=100`,
      );
      // Kapso filtered by customer; an item that omits customer_id is theirs.
      return dataList(listed).map((row) =>
        phoneNumberOf({ ...row, customer_id: row.customer_id ?? customerId }),
      );
    },

    async createMetaWebhook(phoneNumberId, url, secretKey) {
      // Kapso allows one Meta webhook per number: one left by an earlier,
      // half-finished connect is reused, so its id is recorded on retry.
      const hooks = `/whatsapp/phone_numbers/${encodeURIComponent(phoneNumberId)}/webhooks`;
      const [existing] = dataList(
        await call(
          `${hooks}?kind=meta&active=true&url_contains=${encodeURIComponent(url)}&per_page=1`,
        ),
      );
      if (existing) {
        return requiredText(existing, "id");
      }
      const created = await call(hooks, {
        method: "POST",
        body: JSON.stringify({
          whatsapp_webhook: {
            url,
            kind: "meta",
            secret_key: secretKey,
            active: true,
          },
        }),
      });
      return requiredText(dataRecord(created), "id");
    },
  };
}
