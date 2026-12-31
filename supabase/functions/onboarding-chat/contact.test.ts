import { assertEquals } from "jsr:@std/assert@1";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { parseQuestionSet } from "./config.ts";
import {
  bindOpenLink,
  CONTACT_KEYS,
  dropBadPhone,
  linkQuestions,
} from "./contact.ts";
import type { OnboardingLink } from "./store.ts";

const CONFIG = {
  intro: "היי",
  questions: [{ key: "pain", section: "בריף", text: "מה הכאב?", hint: "h" }],
};

const OPEN_LINK: OnboardingLink = {
  id: "link-1",
  tenantId: "org-1",
  clientId: null,
  leadId: null,
  status: "open",
  expired: false,
  answers: {},
  known: {},
  questionSet: CONFIG,
  createdBy: "user-1",
};

const CONTACT = {
  [CONTACT_KEYS.name]: "דנה לוי",
  [CONTACT_KEYS.business]: "סטודיו דנה",
  [CONTACT_KEYS.phone]: "050-123-4567",
};

/** The org's card with the visitor's phone, as find_phone_owner and the lead's row give it. */
interface Owner {
  client_id: string | null;
  lead_id: string | null;
  lead?: { phone: string; email: string | null };
}

/** What the fake database saw: phone lookups, intake bodies and link updates with their filters. */
interface Seen {
  lookups: Array<unknown>;
  intake: Array<Record<string, unknown>>;
  updates: Array<{ row: unknown; filters: Array<string> }>;
}

/** Nothing seen yet. */
function nothingSeen(): Seen {
  return { lookups: [], intake: [], updates: [] };
}

/**
 * A database whose intake answers `leadId`, whose link update matches `bindRows` rows, and where
 * `owner` has the phone; "down" makes the phone lookup fail.
 */
function fakeDb(
  seen: Seen,
  leadId: string | null,
  bindRows = 1,
  owner: Owner | "down" = { client_id: null, lead_id: null },
): DbClient {
  function update(row: unknown) {
    const filters: Array<string> = [];
    seen.updates.push({ row, filters });
    const chain = {
      eq: (column: string, value: string) => {
        filters.push(`${column}=${value}`);
        return chain;
      },
      is: (column: string) => {
        filters.push(`${column} is null`);
        return chain;
      },
      select: () =>
        Promise.resolve({
          data: Array.from({ length: bindRows }, () => ({ id: "link-1" })),
          error: null,
        }),
    };
    return chain;
  }

  const leadRow = {
    eq: () => leadRow,
    maybeSingle: () =>
      Promise.resolve({
        data: owner === "down" ? null : (owner.lead ?? null),
        error: null,
      }),
  };
  return {
    from: () => ({ update, select: () => leadRow }),
    rpc: (_name: string, args: unknown) => {
      seen.lookups.push(args);
      return Promise.resolve(
        owner === "down"
          ? { data: null, error: { message: "down" } }
          : { data: [owner], error: null },
      );
    },
    functions: {
      invoke: (_name: string, options: { body: Record<string, unknown> }) => {
        seen.intake.push(options.body);
        return Promise.resolve({
          data: leadId ? { lead_id: leadId } : {},
          error: null,
        });
      },
    },
  } as unknown as DbClient;
}

Deno.test(
  "an open link asks the contact details first; a card's link does not",
  () => {
    assertEquals(
      linkQuestions(OPEN_LINK)?.questions.map((q) => q.key),
      [CONTACT_KEYS.name, CONTACT_KEYS.business, CONTACT_KEYS.phone, "pain"],
    );
    assertEquals(
      linkQuestions({ ...OPEN_LINK, leadId: "lead-1" })?.questions.map(
        (q) => q.key,
      ),
      ["pain"],
    );
    assertEquals(parseQuestionSet(CONFIG)?.questions.length, 1);
  },
);

Deno.test("a phone that is not Israeli is dropped so it is asked again", () => {
  assertEquals(dropBadPhone({ [CONTACT_KEYS.phone]: "12345", pain: "x" }), {
    pain: "x",
  });
  assertEquals(dropBadPhone({ [CONTACT_KEYS.phone]: "0501234567" }), {
    [CONTACT_KEYS.phone]: "0501234567",
  });
});

Deno.test(
  "name and phone save a lead in the link's org and bind the link",
  async () => {
    const seen = nothingSeen();

    const bound = await bindOpenLink(
      fakeDb(seen, "lead-9"),
      OPEN_LINK,
      CONTACT,
    );

    assertEquals(bound.leadId, "lead-9");
    assertEquals(bound.known, { name: "דנה לוי", business: "סטודיו דנה" });
    assertEquals(seen.intake[0].tenant_id, "org-1");
    assertEquals(seen.intake[0].phone, "0501234567");
    assertEquals(seen.updates[0].filters, [
      "tenant_id=org-1",
      "id=link-1",
      "lead_id is null",
      "client_id is null",
    ]);
  },
);

Deno.test(
  "nothing is saved before the phone, or for a link that has a card",
  async () => {
    const seen = nothingSeen();
    const noPhone = { [CONTACT_KEYS.name]: "דנה לוי" };

    await bindOpenLink(fakeDb(seen, "lead-9"), OPEN_LINK, noPhone);
    await bindOpenLink(
      fakeDb(seen, "lead-9"),
      { ...OPEN_LINK, clientId: "client-1" },
      CONTACT,
    );

    assertEquals(seen.intake.length, 0);
    assertEquals(seen.updates.length, 0);
  },
);

Deno.test("a link another turn already bound stays as it was", async () => {
  const seen = nothingSeen();

  const bound = await bindOpenLink(
    fakeDb(seen, "lead-9", 0),
    OPEN_LINK,
    CONTACT,
  );

  assertEquals(bound.leadId, null);
});

Deno.test(
  "a phone of the org's client binds the link to that client and makes no lead",
  async () => {
    const seen = nothingSeen();

    const bound = await bindOpenLink(
      fakeDb(seen, "lead-9", 1, { client_id: "client-7", lead_id: "lead-3" }),
      OPEN_LINK,
      CONTACT,
    );

    assertEquals([bound.clientId, bound.leadId], ["client-7", null]);
    assertEquals(seen.lookups, [
      { p_tenant_id: "org-1", p_match_key: "501234567" },
    ]);
    assertEquals(seen.intake, []);
    // What the chat knows is what he typed, never what the card holds.
    assertEquals(bound.known, { name: "דנה לוי", business: "סטודיו דנה" });
  },
);

Deno.test(
  "a lead that has an e-mail is sent with it, so the intake knows it as returning",
  async () => {
    const seen = nothingSeen();
    const lead = { phone: "+972501234567", email: "dana@example.com" };

    const bound = await bindOpenLink(
      fakeDb(seen, "lead-3", 1, { client_id: null, lead_id: "lead-3", lead }),
      OPEN_LINK,
      CONTACT,
    );

    assertEquals([bound.clientId, bound.leadId], [null, "lead-3"]);
    assertEquals(seen.intake[0].phone, lead.phone);
    assertEquals(seen.intake[0].email, lead.email);
  },
);

Deno.test(
  "a failed phone lookup makes no lead; the next turn tries again",
  async () => {
    const seen = nothingSeen();

    const bound = await bindOpenLink(
      fakeDb(seen, "lead-9", 1, "down"),
      OPEN_LINK,
      CONTACT,
    );

    assertEquals(bound, OPEN_LINK);
    assertEquals(seen.intake, []);
    assertEquals(seen.updates, []);
  },
);

Deno.test("a link that started open keeps its count once it is bound", () => {
  const bound = { ...OPEN_LINK, leadId: "lead-1", answers: CONTACT };
  assertEquals(
    linkQuestions(bound)?.questions.length,
    linkQuestions(OPEN_LINK)?.questions.length,
  );
});
