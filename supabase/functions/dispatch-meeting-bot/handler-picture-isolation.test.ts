// Picture loading must not run when the handler answers 403 before dispatch.
// Under CPU load, stray async warnings from an abandoned load leaked into other
// tests that capture console.warn.
import { assertEquals } from "jsr:@std/assert@1";
import {
  OTHER_TENANT,
  runGated,
  TENANT,
} from "../_shared/auth/tenant-member-gate.test-fixture.ts";
import { meetingBotPicturePath } from "../_shared/meeting-bot/bot-picture.ts";
import {
  createFakeDb,
  fakeClient,
} from "../_shared/meeting-bot/fake-db.test-fixture.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { withRuntime } from "../_shared/testing/served-handler.ts";
import { loadMeetingBotPicture } from "./load-bot-picture.ts";

const ENTRY = new URL("./index.ts", import.meta.url);
const APP_URL = "https://staging.example.test";
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

/** Spins `count` tight loops for about `ms` each. */
function startBusyLoops(count: number, ms = 40): Array<Promise<void>> {
  return Array.from({ length: count }, () =>
    Promise.resolve().then(() => {
      const end = performance.now() + ms;
      while (performance.now() < end) {
        // keep the event loop starved enough to interleave async picture work
      }
    }),
  );
}

async function runOrgAvatarWarningCase(): Promise<Array<string>> {
  const tenantId = TENANT;
  const downloads: Array<string> = [];
  const base = createFakeDb({
    ai_agents: [
      {
        tenant_id: tenantId,
        is_carmen: true,
        name: "כרמן",
        metadata: {
          visual_identity: {
            avatarPath: `${tenantId}/agent-avatars/../../other/x.jpeg`,
          },
        },
      },
    ],
    profiles: [{ id: "user-1", minime_gender: "male" }],
  });
  const tableClient = fakeClient(base);
  const db = {
    from: tableClient.from.bind(tableClient),
    storage: {
      from: () => ({
        download: (path: string) => {
          downloads.push(path);
          return Promise.resolve({
            data: new Blob([JPEG]),
            error: null,
          });
        },
      }),
    },
  } as unknown as Pick<DbClient, "from" | "storage">;

  const asked: Array<string> = [];
  const fetch = (input: string | URL | Request): Promise<Response> => {
    asked.push(String(input));
    return Promise.resolve(new Response(JPEG));
  };
  const warnings: Array<string> = [];
  const realWarn = console.warn;
  console.warn = (...args: Array<unknown>) => {
    warnings.push(args.join(" "));
  };

  try {
    await loadMeetingBotPicture({
      tenantId,
      db,
      userId: "user-1",
      appUrl: APP_URL,
      fetch,
    });
  } finally {
    console.warn = realWarn;
  }

  assertEquals(downloads, []);
  assertEquals(asked, [`${APP_URL}${meetingBotPicturePath("male")}`]);
  return warnings;
}

async function runHandlerRefusedForeignAgency(): Promise<void> {
  const run = await withRuntime(
    {
      env: {
        SUPABASE_URL: "https://fake.supabase.co",
        SUPABASE_ANON_KEY: "anon-key",
        SUPABASE_SERVICE_ROLE_KEY: "service-key",
        RECALL_API_KEY: "recall-key",
        APP_URL,
        GOOGLE_API_KEY: "google-key",
      },
      fetch: globalThis.fetch,
    },
    async () =>
      await runGated(
        ENTRY,
        {
          meeting_url: "https://zoom.us/j/123456789",
          tenant_id: TENANT,
          agency_id: "agency-other",
          summary_scope: "agency",
        },
        "member",
        {
          agencies: [{ id: "agency-other", tenant_id: OTHER_TENANT }],
        },
      ),
  );
  assertEquals(run.status, 403);
}

Deno.test(
  "org avatar warn capture stays stable while the handler refuses under CPU load",
  { sanitizeOps: false, sanitizeResources: false },
  async () => {
    for (let i = 0; i < 20; i++) {
      const busy = startBusyLoops(12);
      const [warnings] = await Promise.all([
        (async () => {
          await runHandlerRefusedForeignAgency();
          return await runOrgAvatarWarningCase();
        })(),
        ...busy,
      ]);
      assertEquals(warnings.length, 1);
      assertEquals(warnings[0].includes("rejected org identity avatar"), true);
    }
  },
);
