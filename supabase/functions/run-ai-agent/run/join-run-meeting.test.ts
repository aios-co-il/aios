import { assertEquals } from "jsr:@std/assert@1";
import type { KeptKind } from "../fast-lane/kept-kinds.ts";
import { joinRunMeeting } from "./join-run-meeting.ts";
import type { RunState } from "./state.ts";

/** The tools a turn with a meeting link in it calls on its own. */
async function calledFor(keptTurn?: KeptKind): Promise<Array<string>> {
  const called: Array<string> = [];
  const run = {
    keptTurn,
    command_text: "תזכירי לי בשמונה https://meet.google.com/abc-defg-hij",
    isCarmenAgent: true,
    agent: { name: "לילו" },
    input: {},
    dependencies: {
      corsHeaders: {},
      executeTool: ({ name }: { name: string }) => {
        called.push(name);
        return Promise.resolve({ success: true });
      },
    },
  } as unknown as RunState;
  await joinRunMeeting(run);
  return called;
}

Deno.test("a meeting link sends the bot, but not from a reminder", async () => {
  assertEquals(await calledFor(), ["join_meeting_for_client"]);
  assertEquals(await calledFor("reminder"), []);
});
