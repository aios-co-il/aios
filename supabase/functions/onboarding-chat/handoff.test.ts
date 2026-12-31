import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { handOffToMarketing } from "./handoff.ts";
import type { OnboardingLink } from "./store.ts";

const WORKER_ON = { CLAUDE_SESSION_WORKER: "1" };

const LEAD_LINK: OnboardingLink = {
  id: "link-1",
  tenantId: "org-1",
  clientId: null,
  leadId: "lead-1",
  status: "done",
  expired: false,
  answers: {},
  known: {},
  questionSet: {},
  createdBy: "user-1",
};
const CLIENT_LINK = { ...LEAD_LINK, clientId: "client-1", leadId: null };

const LEAD = {
  id: "lead-1",
  tenant_id: "org-1",
  contact_name: "דנה",
  company_name: "סטודיו דנה",
};

const ROUTE = {
  id: "route-1",
  tenant_id: "org-1",
  owner_user_id: "user-1",
  purpose: "onboarding",
  active: true,
  label: "שיווק",
  cloud_session_id: "session_1",
};

type Row = Record<string, unknown>;

/** What one hand-off did: its result, the tables it read, the queued prompt, the errors it logged. */
interface Outcome {
  result: string;
  tables: Array<string>;
  prompt: string;
  errors: Array<string>;
}

/** Runs a hand-off on a database that, like Postgres, refuses a card column its table lacks. */
async function handOff(
  link: OnboardingLink,
  tables: Record<string, Array<Row>>,
): Promise<Outcome> {
  const seen: Outcome = { result: "", tables: [], prompt: "", errors: [] };
  function from(table: string) {
    seen.tables.push(table);
    let rows = tables[table] ?? [];
    let error: { message: string } | null = null;
    const chain = {
      select: (columns: string) => {
        const missing = columns
          .split(", ")
          .find((c) => ["clients", "leads"].includes(table) && !hasColumn(c));
        if (missing) {
          error = { message: `column ${table}.${missing} does not exist` };
        }
        return chain;
      },
      insert: (row: Row) => {
        seen.prompt = String(row.prompt);
        rows = [{ id: "message-1" }];
        return chain;
      },
      eq: (column: string, value: unknown) => {
        rows = rows.filter((row) => !(column in row) || row[column] === value);
        return chain;
      },
      order: () => chain,
      limit: () => chain,
      maybeSingle: () => Promise.resolve({ data: rows[0] ?? null, error }),
      single: () => Promise.resolve({ data: rows[0], error }),
      then: (resolve: (v: unknown) => void) => resolve({ data: rows, error }),
    };
    function hasColumn(column: string): boolean {
      return (tables[table] ?? []).every((row) => column in row);
    }
    return chain;
  }
  const original = console.error;
  console.error = (line: string) => seen.errors.push(line);
  try {
    seen.result = await handOffToMarketing(
      { from } as unknown as DbClient,
      link,
      "תשובות",
      WORKER_ON,
    );
  } finally {
    console.error = original;
  }
  return seen;
}

/** An org with an onboarding route whose worker sends at once, and the given cards. */
function routedOrg(cards: Record<string, Array<Row>>) {
  return {
    carmen_project_routes: [ROUTE],
    ai_conversations: [{ id: "conversation-1" }],
    claude_session_messages: [{ status: "sent" }],
    ...cards,
  };
}

Deno.test("a lead's hand-off is sent with the contact's name", async () => {
  const seen = await handOff(LEAD_LINK, routedOrg({ leads: [LEAD] }));
  assertEquals(seen.errors, []);
  assertEquals(seen.result, "sent");
  assertStringIncludes(seen.prompt, "ליד דנה\n");
});

Deno.test("a lead with no contact name goes by its company", async () => {
  const lead = { ...LEAD, contact_name: null };
  const seen = await handOff(LEAD_LINK, routedOrg({ leads: [lead] }));
  assertStringIncludes(seen.prompt, "ליד סטודיו דנה\n");
});

Deno.test("a client's hand-off is sent with the client's name", async () => {
  const client = { id: "client-1", tenant_id: "org-1", name: "מאפייה" };
  const seen = await handOff(CLIENT_LINK, routedOrg({ clients: [client] }));
  assertEquals(seen.result, "sent");
  assertStringIncludes(seen.prompt, "לקוח מאפייה\n");
});

Deno.test("another org's lead never gives its name", async () => {
  const lead = { ...LEAD, tenant_id: "org-2" };
  const seen = await handOff(LEAD_LINK, routedOrg({ leads: [lead] }));
  assertStringIncludes(seen.prompt, "ליד (בלי שם)");
});

Deno.test("an org with no onboarding route reads no card", async () => {
  const seen = await handOff(LEAD_LINK, { leads: [LEAD] });
  assertEquals(seen.result, "skipped");
  assertEquals(seen.tables, ["carmen_project_routes"]);
  assertEquals(seen.errors, []);
});
