import { assertEquals } from "jsr:@std/assert@1";
import { recordingClient } from "../../tests/recording-client.ts";
import {
  CARD_ENTRY_LIMIT,
  loadCardEntries,
  weeklyUpdateSince,
} from "./card-entries.ts";
import { CLIENT, entry } from "./group-fixtures.ts";

const since = new Date("2026-11-01T00:00:00Z");

Deno.test("loadCardEntries", async (t) => {
  await t.step(
    "reads the shared card of the clients in play, whoever wrote on it",
    async () => {
      const partnerEntry = {
        client_id: CLIENT,
        created_at: "2026-11-01T10:00:00Z",
        source: "human",
        source_ref: null,
        update_type: "general",
        content: "עדכון מהשותף",
      };
      const { db, calls } = recordingClient(() => [partnerEntry]);
      const entries = await loadCardEntries(db, { clientIds: [CLIENT], since });
      assertEquals(entries, [partnerEntry]);
      const query = calls[0].query;
      assertEquals(calls[0].path, "client_updates");
      assertEquals(query.get("tenant_id"), null);
      assertEquals(query.get("client_id"), `in.(${CLIENT})`);
    },
  );

  await t.step("reaching the read limit is logged, not silent", async () => {
    const row = {
      client_id: CLIENT,
      created_at: "2026-11-01T10:00:00Z",
      source: "human",
      source_ref: null,
      update_type: "general",
      content: "x",
    };
    const { db } = recordingClient(() =>
      Array.from({ length: CARD_ENTRY_LIMIT }, () => row),
    );
    const warned: Array<unknown> = [];
    const warn = console.warn;
    console.warn = (...args: Array<unknown>) => warned.push(args);
    try {
      await loadCardEntries(db, { clientIds: [CLIENT], since });
    } finally {
      console.warn = warn;
    }
    assertEquals(warned.length, 1);
  });

  await t.step("no client: no read", async () => {
    const { db, calls } = recordingClient(() => []);
    assertEquals(await loadCardEntries(db, { clientIds: [], since }), []);
    assertEquals(calls, []);
  });
});

Deno.test("weeklyUpdateSince", async (t) => {
  const at = "2026-11-09T09:00:00Z";
  const weekly = (created_at: string, source = "human") =>
    entry(created_at, "סיכום השבוע", source, null, "weekly_update");

  await t.step("a person's weekly update from three days before on", () => {
    assertEquals(
      weeklyUpdateSince([weekly("2026-11-08T09:00:00Z")], CLIENT, at),
      true,
    );
  });

  await t.step(
    "last week's, another client's or another kind is not it",
    () => {
      for (const other of [
        weekly("2026-11-02T10:00:00Z"),
        { ...weekly("2026-11-08T09:00:00Z"), client_id: "other" },
        weekly("2026-11-08T09:00:00Z", "automation"),
        entry("2026-11-08T09:00:00Z", "דיברתי עם הלקוח"),
      ]) {
        assertEquals(weeklyUpdateSince([other], CLIENT, at), false);
      }
    },
  );
});
