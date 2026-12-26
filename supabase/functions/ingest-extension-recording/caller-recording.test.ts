import { assertEquals, assertRejects } from "jsr:@std/assert@1";

import type { DbClient } from "../_shared/supabase-clients.ts";
import { recordingForCaller } from "./caller-recording.ts";

const USER = "user-1";
const APP_ORG = "org-app";

type Row = Record<string, unknown>;

/** A client over in-memory rows that applies the eq/in filters the module sends. */
function fakeClient(tables: Record<string, Array<Row>>, failing?: string) {
  const from = (table: string) => {
    let rows = tables[table] ?? [];
    const error = table === failing ? { message: "boom" } : null;
    const query = {
      select: () => query,
      eq: (column: string, value: unknown) => {
        rows = rows.filter((row) => row[column] === value);
        return query;
      },
      in: (column: string, values: Array<unknown>) => {
        rows = rows.filter((row) => values.includes(row[column]));
        return query;
      },
      maybeSingle: () => Promise.resolve({ data: rows[0] ?? null, error }),
      then: (resolve: (result: unknown) => void) =>
        resolve({ data: rows, error }),
    };
    return query;
  };
  return { from } as unknown as DbClient;
}

const upload = (over: Row = {}): Row => ({
  id: "rec-1",
  tenant_id: APP_ORG,
  file_path: `${APP_ORG}/app/${USER}/1.m4a`,
  ...over,
});

const member = {
  tenant_users: [{ user_id: USER, tenant_id: APP_ORG }],
};

const find = (caller: DbClient, admin: DbClient) =>
  recordingForCaller(caller, admin, USER, "rec-1");

Deno.test("recordingForCaller", async (t) => {
  await t.step(
    "returns a recording RLS shows, whoever uploaded it",
    async () => {
      const row = upload({ file_path: `${APP_ORG}/1.m4a` });

      const found = await find(
        fakeClient({ zoom_recordings: [row] }),
        fakeClient({}),
      );

      assertEquals(found?.id, "rec-1");
    },
  );

  await t.step(
    "finds the caller's app upload in an organization the site has closed",
    async () => {
      const found = await find(
        fakeClient(member),
        fakeClient({ zoom_recordings: [upload()] }),
      );

      assertEquals(found?.id, "rec-1");
    },
  );

  await t.step("hides an upload after the caller left the org", async () => {
    const found = await find(
      fakeClient({ tenant_users: [{ user_id: USER, tenant_id: "other" }] }),
      fakeClient({ zoom_recordings: [upload()] }),
    );

    assertEquals(found, null);
  });

  await t.step(
    "hides what the caller did not upload from the app",
    async () => {
      const others = [
        `${APP_ORG}/1.m4a`,
        `${APP_ORG}/app/user-2/1.m4a`,
        `other/app/${USER}/1.m4a`,
        null,
      ];
      for (const file_path of others) {
        const found = await find(
          fakeClient(member),
          fakeClient({ zoom_recordings: [upload({ file_path })] }),
        );

        assertEquals(found, null, String(file_path));
      }
    },
  );

  await t.step("fails loudly when a read fails", async () => {
    await assertRejects(() =>
      find(fakeClient(member, "tenant_users"), fakeClient({})),
    );
  });
});
