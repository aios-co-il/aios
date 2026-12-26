import { assertEquals } from "jsr:@std/assert@1";
import { meetingBotPicturePath } from "../_shared/meeting-bot/bot-picture.ts";
import {
  createFakeDb,
  fakeClient,
} from "../_shared/meeting-bot/fake-db.test-fixture.ts";
import { loadMeetingBotPicture } from "./load-bot-picture.ts";

const APP_URL = "https://staging.example.test";
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

/** A fetch that records the addresses it was asked for and answers with a JPEG. */
function fakeFetch() {
  const asked: Array<string> = [];
  /** Stands in for the web app. */
  function fetch(input: string | URL | Request): Promise<Response> {
    asked.push(String(input));
    return Promise.resolve(new Response(JPEG));
  }
  return { asked, fetch };
}

Deno.test(
  "a sender whose character is לילו sends the bot as לילו, not the Mini Me",
  async () => {
    const { asked, fetch } = fakeFetch();
    const db = fakeClient(
      createFakeDb({
        profiles: [{ id: "user-1", minime_gender: "male", gender: null }],
        ai_agents: [],
        tenant_settings: [],
        carmen_persona_choices: [
          { tenant_id: "t-test", user_id: "user-1", persona_key: "lilo" },
        ],
      }),
    );

    await loadMeetingBotPicture({
      tenantId: "t-test",
      db,
      userId: "user-1",
      appUrl: APP_URL,
      fetch,
    });

    assertEquals(asked, [`${APP_URL}${meetingBotPicturePath("lilo")}`]);
  },
);

Deno.test(
  "an org whose Mini Me pack is לילו sends the bot as לילו",
  async () => {
    const { asked, fetch } = fakeFetch();
    const db = fakeClient(
      createFakeDb({
        profiles: [],
        ai_agents: [],
        carmen_persona_choices: [],
        tenant_settings: [
          {
            tenant_id: "t-test",
            setting_key: "carmen_minime_pack",
            setting_value: { pack: "lilo" },
          },
        ],
      }),
    );

    await loadMeetingBotPicture({
      tenantId: "t-test",
      db,
      userId: null,
      appUrl: APP_URL,
      fetch,
    });

    assertEquals(asked, [`${APP_URL}${meetingBotPicturePath("lilo")}`]);
  },
);

Deno.test(
  "an org whose assistant is named זומי sends the bot as זומי",
  async () => {
    const { asked, fetch } = fakeFetch();
    const db = fakeClient(
      createFakeDb({
        profiles: [],
        ai_agents: [
          {
            id: "agent-1",
            tenant_id: "t-test",
            name: "זומי",
            is_carmen: true,
            metadata: {},
          },
        ],
        carmen_persona_choices: [],
        tenant_settings: [],
      }),
    );

    await loadMeetingBotPicture({
      tenantId: "t-test",
      db,
      userId: null,
      appUrl: APP_URL,
      fetch,
    });

    assertEquals(asked, [`${APP_URL}${meetingBotPicturePath("zumi")}`]);
  },
);
