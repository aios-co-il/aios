// line-lookup: which lines a delivery may touch, against a fake database
// that applies the query's filters, so a dropped filter fails a test.
import { assertEquals } from "jsr:@std/assert@1";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { lineForNumber, linesForWaba } from "./line-lookup.ts";

type Row = Record<string, unknown>;

const TENANT_A = "tenant-a";
const TENANT_B = "tenant-b";

/** A read-only client over `tables` that honours eq, in and settings->> filters. */
function fakeAdmin(tables: Record<string, Array<Row>>): SupabaseClient {
  const query = (rows: Array<Row>) => {
    const narrow = (keep: (row: Row) => boolean) => query(rows.filter(keep));
    return {
      select: () => query(rows),
      eq: (column: string, value: unknown) =>
        narrow((row) => row[column] === value),
      in: (column: string, values: Array<unknown>) =>
        narrow((row) => values.includes(row[column])),
      filter: (path: string, _op: "eq", value: unknown) => {
        const key = path.replace("settings->>", "");
        return narrow((row) => (row.settings as Row | null)?.[key] === value);
      },
      maybeSingle: () =>
        Promise.resolve({ data: rows[0] ?? null, error: null }),
      then: (resolve: (result: { data: Array<Row>; error: null }) => void) =>
        resolve({ data: rows, error: null }),
    };
  };
  return { from: (table: string) => query(tables[table] ?? []) } as never;
}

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
    const admin = fakeAdmin({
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
    const admin = fakeAdmin({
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
    const admin = fakeAdmin({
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
