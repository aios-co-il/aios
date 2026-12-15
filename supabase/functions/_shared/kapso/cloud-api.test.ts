// cloudApiTransport: a line uses Kapso's proxy only when kapso_whatsapp_lines
// lists it for the line's own tenant and the number its settings name.
import { assertEquals } from "jsr:@std/assert@1";
import { cloudApiTransport } from "./cloud-api.ts";
import { filteringAdmin } from "./filtering-admin.test-fixture.ts";

const KAPSO_ROW = {
  integration_id: "line-1",
  tenant_id: "tenant-a",
  phone_number_id: "555",
  waba_id: "waba-1",
};
const SETTINGS = { phone_number_id: "555", waba_id: "waba-1" };

/** Runs `body` with KAPSO_API_KEY set. */
async function withKapsoKey(body: () => Promise<void>) {
  Deno.env.set("KAPSO_API_KEY", "kapso-key");
  try {
    await body();
  } finally {
    Deno.env.delete("KAPSO_API_KEY");
  }
}

Deno.test("a listed line of its own tenant goes through Kapso", async () => {
  await withKapsoKey(async () => {
    const admin = filteringAdmin({ kapso_whatsapp_lines: [KAPSO_ROW] });

    const route = await cloudApiTransport(
      admin,
      { id: "line-1", tenant_id: "tenant-a" },
      SETTINGS,
    );

    assertEquals(route.ok && route.transport.provider, "kapso");
  });
});

Deno.test(
  "a line listed for another tenant does not get the Kapso key",
  async () => {
    await withKapsoKey(async () => {
      const admin = filteringAdmin({ kapso_whatsapp_lines: [KAPSO_ROW] });

      const route = await cloudApiTransport(
        admin,
        { id: "line-1", tenant_id: "tenant-b" },
        SETTINGS,
      );

      assertEquals(route, { ok: false, error: "meta_whatsapp_token_missing" });
    });
  },
);
