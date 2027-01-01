import {
  assertEquals,
  assertObjectMatch,
  assertRejects,
} from "jsr:@std/assert@1";
import { bindToolRoute } from "../tool-execution/route.ts";
import { executorClient } from "./executor-client.test-fixture.ts";
import { executeRecordActionEpisode } from "./record-action-episode.ts";

const route = bindToolRoute(executeRecordActionEpisode);

Deno.test(
  "record_action_episode rejects an invalid summary before database access",
  async () => {
    for (const summary of [{ bad: true }, undefined, ""]) {
      const fixture = executorClient([{ id: "episode" }]);
      await assertRejects(
        async () => {
          await route(
            { action_type: "campaign_analysis", summary },
            fixture.context,
            async () => undefined,
          );
        },
        Error,
        "summary",
      );
      assertEquals(fixture.calls, []);
    }
  },
);

Deno.test(
  "record_action_episode stores the first 4000 characters of a valid summary",
  async () => {
    const fixture = executorClient([{ id: "episode" }]);
    const summary = "x".repeat(4000);
    assertEquals(
      await route(
        { action_type: "campaign_analysis", summary: summary + "end" },
        fixture.context,
        async () => undefined,
      ),
      {
        episode_id: "episode",
        recorded: true,
      },
    );
    assertObjectMatch(fixture.calls[0].body as object, { summary });
  },
);

Deno.test(
  "record_action_episode names the WhatsApp chat it was learned in",
  async () => {
    const fixture = executorClient([{ id: "episode" }]);
    await route(
      { action_type: "campaign_analysis", summary: "x" },
      {
        ...fixture.context,
        waChatScope: { chat_id: "1@g.us", is_group: true },
      },
      async () => undefined,
    );
    assertObjectMatch(fixture.calls[0].body as object, {
      participants: { chat_id: "1@g.us" },
    });
  },
);
