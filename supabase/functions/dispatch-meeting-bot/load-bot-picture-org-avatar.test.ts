import { assertEquals } from "jsr:@std/assert@1";
import { meetingBotPicturePath } from "../_shared/meeting-bot/bot-picture.ts";
import {
  createFakeDb,
  fakeClient,
} from "../_shared/meeting-bot/fake-db.test-fixture.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { loadMeetingBotPicture } from "./load-bot-picture.ts";

const APP_URL = "https://staging.example.test";
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

/** A fetch that records requested URLs. */
function fakeFetch(respond: () => Response) {
  const asked: Array<string> = [];
  const fetch = (input: string | URL | Request): Promise<Response> => {
    asked.push(String(input));
    return Promise.resolve(respond());
  };
  return { asked, fetch };
}

Deno.test(
  "an unsafe org identity avatar path is skipped and Mini Me is used",
  async () => {
    const tenantId = "t-test";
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

    const { asked, fetch } = fakeFetch(() => new Response(JPEG));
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
    assertEquals(
      warnings.some((line) => line.includes("rejected org identity avatar")),
      true,
    );
  },
);
