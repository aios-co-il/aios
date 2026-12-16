import { assertEquals } from "jsr:@std/assert@1";
import { enrichLeadPayloadData } from "./lead-payload.ts";

type LeadRow = {
  id: string;
  tenant_id: string;
  notes: string | null;
  email: string | null;
  contact_name: string | null;
  phone: string | null;
  company_name: string | null;
  source: string | null;
  status: string | null;
  campaign_name: string | null;
  agency_id: string | null;
};

function fakeSupabase(leads: Array<LeadRow>) {
  return {
    from(table: string) {
      if (table !== "leads") {
        throw new Error(`unexpected table ${table}`);
      }
      const filters: Record<string, unknown> = {};
      const chain = {
        select() {
          return chain;
        },
        eq(column: string, value: unknown) {
          filters[column] = value;
          return chain;
        },
        maybeSingle() {
          const match =
            leads.find((row) =>
              Object.entries(filters).every(
                ([k, v]) => row[k as keyof LeadRow] === v,
              ),
            ) ?? null;
          return Promise.resolve({ data: match, error: null });
        },
      };
      return chain;
    },
  };
}

const OTHER_TENANT_LEAD: LeadRow = {
  id: "lead-other",
  tenant_id: "tenant-b",
  notes: "secret notes",
  email: "secret@other.test",
  contact_name: "Other Contact",
  phone: "0501112222",
  company_name: "Other Co",
  source: "facebook",
  status: "new",
  campaign_name: "Other Campaign",
  agency_id: "agency-b",
};

const OWN_TENANT_LEAD: LeadRow = {
  id: "lead-own",
  tenant_id: "tenant-a",
  notes: "own notes",
  email: "own@tenant.test",
  contact_name: "Own Contact",
  phone: "0503334444",
  company_name: "Own Co",
  source: "website",
  status: "qualified",
  campaign_name: "Own Campaign",
  agency_id: "agency-a",
};

Deno.test(
  "enrichLeadPayloadData enriches nothing when lead_id belongs to another tenant",
  async () => {
    const supabase = fakeSupabase([OTHER_TENANT_LEAD, OWN_TENANT_LEAD]);
    const payload = { lead_id: "lead-other" };

    const result = await enrichLeadPayloadData(supabase, payload, "tenant-a");

    assertEquals(result, payload);
  },
);

Deno.test(
  "enrichLeadPayloadData enriches missing fields for a lead in the run's tenant",
  async () => {
    const supabase = fakeSupabase([OTHER_TENANT_LEAD, OWN_TENANT_LEAD]);
    const payload = { lead_id: "lead-own" };

    const result = await enrichLeadPayloadData(supabase, payload, "tenant-a");

    assertEquals(result, {
      lead_id: "lead-own",
      id: "lead-own",
      notes: "own notes",
      email: "own@tenant.test",
      contact_name: "Own Contact",
      phone: "0503334444",
      company_name: "Own Co",
      source: "website",
      status: "qualified",
      campaign_name: "Own Campaign",
      agency_id: "agency-a",
    });
  },
);
