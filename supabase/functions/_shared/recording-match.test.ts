import { assertEquals } from "jsr:@std/assert@1";
import { matchClientFromParticipantEmails } from "./client-email-match.ts";
import { matchRecordingToClient } from "./recording-match.ts";

Deno.test("recording match reuses participant email matching", () => {
  const clients = [{ id: "c1", name: "בילבי", email: "ceo@bilbi.com" }];
  assertEquals(
    matchClientFromParticipantEmails(
      ["host@aios.co.il", "ceo@bilbi.com"],
      clients,
      ["host@aios.co.il"],
    )?.id,
    "c1",
  );
});

/** The match for a transcript when the model answers client c1 with high confidence. */
async function matchWithConfidentModel(
  clientName: string,
  transcription: string,
) {
  const rows: Record<string, Array<Record<string, unknown>>> = {
    clients: [{ id: "c1", name: clientName, email: null }],
    campaigners: [{ id: "p1", full_name: "דנה", email: null }],
  };
  const admin = {
    from: (table: string) => {
      const query = {
        select: () => query,
        eq: () => query,
        then: (resolve: (result: { data: unknown }) => void) =>
          resolve({ data: rows[table] }),
      };
      return query;
    },
  };
  const realFetch = globalThis.fetch;
  globalThis.fetch = () =>
    Promise.resolve(
      Response.json({
        choices: [
          {
            message: {
              content: JSON.stringify({
                match_type: "client",
                client_id: "c1",
                confidence: "high",
                campaigner_ids: [],
              }),
            },
          },
        ],
      }),
    );
  try {
    return await matchRecordingToClient(admin, "key", {
      tenant_id: "t1",
      meeting_topic: "Zoom",
      transcription,
      host_email: null,
    });
  } finally {
    globalThis.fetch = realFetch;
  }
}

Deno.test(
  "a speaker who shares a client's first name only suggests the client",
  async () => {
    const match = await matchWithConfidentModel(
      "דנה מוטורס",
      "[00:00] דנה כהן: בוקר טוב, נעבור על הלקוחות",
    );
    assertEquals(match.clientId, "c1");
    assertEquals(match.autoAssign, false);
  },
);

Deno.test(
  "a speaker's name alone does not assign a one-word client",
  async () => {
    const spokenBy = await matchWithConfidentModel(
      "דנה",
      "[00:00] דנה כהן: בוקר טוב\n[00:05] יעל: בוקר טוב",
    );
    assertEquals(spokenBy.clientId, "c1");
    assertEquals(spokenBy.autoAssign, false);
    const mentioned = await matchWithConfidentModel(
      "דנה",
      "[00:00] יעל: נעבור על הקמפיין של דנה",
    );
    assertEquals(mentioned.autoAssign, true);
  },
);

Deno.test("a client who speaks under their full name is assigned", async () => {
  const match = await matchWithConfidentModel(
    "דנה לוי",
    "[00:00] יעל: בוקר טוב\n[00:05] דנה לוי: בוקר טוב",
  );
  assertEquals(match.autoAssign, true);
  const twoSpeakers = await matchWithConfidentModel(
    "דנה לוי",
    "[00:00] דנה כהן: בוקר טוב\n[00:05] יעל לוי: בוקר טוב",
  );
  assertEquals(twoSpeakers.autoAssign, false);
});

Deno.test("a client named in the meeting is assigned", async () => {
  const match = await matchWithConfidentModel(
    "דנה מוטורס",
    "[00:00] יעל: הקמפיין של דנה מוטורס עלה אתמול",
  );
  assertEquals(match.clientId, "c1");
  assertEquals(match.autoAssign, true);
});
