import { assertEquals } from "jsr:@std/assert@1";
import { DEFAULT_ASSISTANT_NAME } from "../carmen/assistant-name.ts";
import { meetingBotName } from "./bot-name.ts";

Deno.test("the meeting bot joins under the assistant's name", () => {
  assertEquals(meetingBotName("מיני מי"), "מיני מי · מתמלל ומסכם");
  assertEquals(meetingBotName("לילו"), "לילו · מתמלל ומסכם");
  assertEquals(meetingBotName("כרמן"), "כרמן · מתמלל ומסכם");
  assertEquals(meetingBotName(), `${DEFAULT_ASSISTANT_NAME} · מתמלל ומסכם`);
});
