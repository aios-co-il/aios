// line-lookup: which lines a delivery may touch, against a fake database
// that applies the query's filters, so a dropped filter fails a test.
import { assertEquals } from "jsr:@std/assert@1";
import { filteringAdmin } from "../_shared/kapso/filtering-admin.test-fixture.ts";
import { lineForNumber, linesForWaba } from "./line-lookup.ts";

const TENANT_A = "tenant-a";
const TENANT_B = "tenant-b";

const line = (id: string, tenant: string, waba: string, number: string) => ({
  id,
  tenant_id: tenant,
  integration_type: "meta_whatsapp",
  is_active: true,
  settings: { waba_id: waba, phone_number_id: number },
});

Deno.test(
  "a Meta account update leaves out a Kapso line whose settings name the WABA",
  async () => {
    const admin = filteringAdmin({
      tenant_integrations: [
        line("kapso-1", TENANT_A, "waba-b", "555"),
        line("meta-1", TENANT_B, "waba-b", "777"),
      ],
      // The Kapso line was connected for WABA A; its settings now say B.
      kapso_whatsapp_lines: [
        {
          integration_id: "kapso-1",
          tenant_id: TENANT_A,
          waba_id: "waba-a",
          phone_number_id: "555",
        },
      ],
    });

    const lines = await linesForWaba(admin, "meta", "waba-b");

    assertEquals(
      lines.map((row) => row.id),
      ["meta-1"],
    );
  },
);

Deno.test(
  "a Kapso delivery does not reach a line moved to another tenant",
  async () => {
    const mapping = [
      {
        integration_id: "kapso-1",
        tenant_id: TENANT_A,
        waba_id: "waba-a",
        phone_number_id: "555",
      },
    ];
    const admin = filteringAdmin({
      tenant_integrations: [line("kapso-1", TENANT_B, "waba-a", "555")],
      kapso_whatsapp_lines: mapping,
    });

    assertEquals(await lineForNumber(admin, "kapso", "555"), null);
    assertEquals(await linesForWaba(admin, "kapso", "waba-a"), []);
  },
);

Deno.test(
  "a Kapso delivery reaches its own line, and a Meta one does not",
  async () => {
    const admin = filteringAdmin({
      tenant_integrations: [line("kapso-1", TENANT_A, "waba-a", "555")],
      kapso_whatsapp_lines: [
        {
          integration_id: "kapso-1",
          tenant_id: TENANT_A,
          waba_id: "waba-a",
          phone_number_id: "555",
        },
      ],
    });

    assertEquals((await lineForNumber(admin, "kapso", "555"))?.id, "kapso-1");
    assertEquals(await lineForNumber(admin, "meta", "555"), null);
    assertEquals(await lineForNumber(admin, "kapso", "999"), null);
  },
);

Deno.test(
  "a Kapso delivery skips an inactive line and another tenant's line",
  async () => {
    const mapping = {
      integration_id: "kapso-1",
      tenant_id: TENANT_A,
      waba_id: "waba-a",
      phone_number_id: "555",
    };
    const admin = filteringAdmin({
      tenant_integrations: [
        { ...line("other-1", TENANT_B, "waba-a", "555"), is_active: true },
        { ...line("kapso-1", TENANT_A, "waba-a", "555"), is_active: false },
      ],
      kapso_whatsapp_lines: [mapping],
    });

    // other-1 names the same number in its settings but is not mapped.
    assertEquals(await lineForNumber(admin, "kapso", "555"), null);
    assertEquals(
      (await linesForWaba(admin, "kapso", "waba-a")).map((row) => row.id),
      ["kapso-1"],
    );
  },
);

Deno.test(
  "a Kapso delivery reaches the mapped line, not another line of the tenant",
  async () => {
    const admin = filteringAdmin({
      // An active, unmapped line of the same tenant comes first.
      tenant_integrations: [
        line("meta-1", TENANT_A, "waba-a", "555"),
        line("kapso-1", TENANT_A, "waba-a", "555"),
      ],
      kapso_whatsapp_lines: [
        {
          integration_id: "kapso-1",
          tenant_id: TENANT_A,
          waba_id: "waba-a",
          phone_number_id: "555",
        },
      ],
    });

    assertEquals((await lineForNumber(admin, "kapso", "555"))?.id, "kapso-1");
  },
);

Deno.test(
  "a Kapso delivery skips a mapped row that is no longer a Meta line",
  async () => {
    const admin = filteringAdmin({
      tenant_integrations: [
        {
          ...line("kapso-1", TENANT_A, "waba-a", "555"),
          integration_type: "x",
        },
      ],
      kapso_whatsapp_lines: [
        {
          integration_id: "kapso-1",
          tenant_id: TENANT_A,
          waba_id: "waba-a",
          phone_number_id: "555",
        },
      ],
    });

    assertEquals(await lineForNumber(admin, "kapso", "555"), null);
  },
);
