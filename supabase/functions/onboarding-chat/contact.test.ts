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

/** What the fake database saw: intake bodies and link updates with their filters. */
interface Seen {
  intake: Array<Record<string, unknown>>;
  updates: Array<{ row: unknown; filters: Array<string> }>;
}

/** A database whose intake answers `leadId` and whose link update matches `bindRows` rows. */
function fakeDb(seen: Seen, leadId: string | null, bindRows = 1): DbClient {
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

  return {
    from: () => ({ update }),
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
    const seen: Seen = { intake: [], updates: [] };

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
    const seen: Seen = { intake: [], updates: [] };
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
  const seen: Seen = { intake: [], updates: [] };

  const bound = await bindOpenLink(
    fakeDb(seen, "lead-9", 0),
    OPEN_LINK,
    CONTACT,
  );

  assertEquals(bound.leadId, null);
});
