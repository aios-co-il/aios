// A line connected through Kapso sends through Kapso's proxy, and only when
// kapso_whatsapp_lines lists it with the number its settings name.
import { assertEquals } from "jsr:@std/assert@1";
import { resolved, TENANT } from "../_shared/client-send/fake-guard-db.ts";
import { send, SENDER } from "./index.test-fixture.ts";

Deno.test(
  "send-meta-whatsapp-message sends a Kapso line through Kapso's proxy",
  async () => {
    Deno.env.set("KAPSO_API_KEY", "kapso-key");
    try {
      const { response, provider, rest } = await send(
        { sendKind: "staff_alert" },
        resolved("staff"),
        {
          "GET /tenant_integrations": [
            {
              id: "line-1",
              tenant_id: TENANT,
              user_id: SENDER,
              settings: { provider: "kapso", phone_number_id: "555" },
            },
          ],
          "GET /kapso_whatsapp_lines": [
            { phone_number_id: "555", waba_id: null },
          ],
        },
      );
      assertEquals(response.status, 200);
      assertEquals(
        provider.map((call) => call.path),
        ["https://api.kapso.ai/meta/whatsapp/v24.0/555/messages"],
      );
      assertEquals(
        rest.some((call) => call.path === "/meta_whatsapp_tokens"),
        false,
      );
    } finally {
      Deno.env.delete("KAPSO_API_KEY");
    }
  },
);

Deno.test(
  "send-meta-whatsapp-message refuses a Kapso line when Kapso is not configured",
  async () => {
    const { response, provider } = await send(
      { sendKind: "staff_alert" },
      resolved("staff"),
      {
        "GET /tenant_integrations": [
          {
            id: "line-1",
            tenant_id: TENANT,
            user_id: SENDER,
            settings: { provider: "kapso", phone_number_id: "555" },
          },
        ],
        "GET /kapso_whatsapp_lines": [
          { phone_number_id: "555", waba_id: null },
        ],
      },
    );
    assertEquals(response.status, 400);
    assertEquals(await response.json(), { error: "kapso_not_configured" });
    assertEquals(provider, []);
  },
);

Deno.test(
  "send-meta-whatsapp-message refuses a Kapso line whose settings name another number",
  async () => {
    Deno.env.set("KAPSO_API_KEY", "kapso-key");
    try {
      const { response, provider } = await send(
        { sendKind: "staff_alert" },
        resolved("staff"),
        {
          "GET /tenant_integrations": [
            {
              id: "line-1",
              tenant_id: TENANT,
              user_id: SENDER,
              // Edited by the line's owner to another organization's number.
              settings: { provider: "kapso", phone_number_id: "999" },
            },
          ],
          "GET /kapso_whatsapp_lines": [
            { phone_number_id: "555", waba_id: null },
          ],
        },
      );
      assertEquals(response.status, 400);
      assertEquals(await response.json(), { error: "kapso_line_mismatch" });
      assertEquals(provider, []);
    } finally {
      Deno.env.delete("KAPSO_API_KEY");
    }
  },
);

Deno.test(
  "send-meta-whatsapp-message never gives a line Kapso's key from settings alone",
  async () => {
    Deno.env.set("KAPSO_API_KEY", "kapso-key");
    try {
      const { response, provider } = await send(
        { sendKind: "staff_alert" },
        resolved("staff"),
        {
          "GET /tenant_integrations": [
            {
              id: "line-1",
              tenant_id: TENANT,
              user_id: SENDER,
              settings: { provider: "kapso", phone_number_id: "555" },
            },
          ],
          "GET /meta_whatsapp_tokens": [],
        },
      );
      assertEquals(response.status, 400);
      assertEquals(await response.json(), {
        error: "meta_whatsapp_token_missing",
      });
      assertEquals(provider, []);
    } finally {
      Deno.env.delete("KAPSO_API_KEY");
    }
  },
);
