import { assertStringIncludes } from "jsr:@std/assert@1";
import { SERVER_INSTRUCTIONS } from "./instructions.ts";
import { OWNER_THREAD_TOOLS } from "./owner-thread-tools.ts";
import { TEAM_MEMORY_TOOLS } from "./team-memory-tools.ts";
import { metaAdsTools } from "../run-ai-agent/tool-schemas/meta-ads.ts";
import { messagingTools } from "../run-ai-agent/tool-schemas/messaging.ts";

Deno.test("the instructions name tools that exist", () => {
  const names = messagingTools.map((tool) => tool.name);
  for (const name of ["send_message", "send_whatsapp_to_staff"]) {
    assertStringIncludes(names.join(","), name);
    assertStringIncludes(SERVER_INSTRUCTIONS, name);
  }
});

Deno.test("the instructions say Lilo acts at once and others queue", () => {
  assertStringIncludes(SERVER_INSTRUCTIONS, "agent=claude");
  assertStringIncludes(SERVER_INSTRUCTIONS, "תור האישור");
});

Deno.test("the instructions name the report tools that exist", async () => {
  const { reportScheduleTools } =
    await import("../run-ai-agent/tool-schemas/report-schedules.ts");
  const names = reportScheduleTools.map((tool) => tool.name);
  for (const name of [
    "list_report_schedules",
    "send_report_now",
    "create_report_schedule",
    "preview_report_picture",
  ]) {
    assertStringIncludes(names.join(","), name);
    assertStringIncludes(SERVER_INSTRUCTIONS, name);
  }
});

Deno.test("the instructions name the meeting summary link tool", async () => {
  const { meetingSummaryLinkTools } =
    await import("../run-ai-agent/tool-schemas/meeting-summary-link.ts");
  assertStringIncludes(SERVER_INSTRUCTIONS, meetingSummaryLinkTools[0].name);
});

Deno.test(
  "the instructions name the recording transcription tool",
  async () => {
    const { transcribeRecordingTools } =
      await import("../run-ai-agent/tool-schemas/transcribe-recording.ts");
    assertStringIncludes(SERVER_INSTRUCTIONS, transcribeRecordingTools[0].name);
  },
);

Deno.test("the instructions name the Spotify episode tool", async () => {
  const { spotifyTools } =
    await import("../run-ai-agent/tool-schemas/spotify.ts");
  assertStringIncludes(SERVER_INSTRUCTIONS, spotifyTools[0].name);
});

Deno.test("the instructions name the Spotify player tools", async () => {
  const { spotifyPlayerTools } =
    await import("../run-ai-agent/tool-schemas/spotify-player.ts");
  for (const tool of spotifyPlayerTools) {
    assertStringIncludes(SERVER_INSTRUCTIONS, tool.name);
  }
});

Deno.test(
  "the instructions name the shared memory tools and the live check",
  () => {
    const names = TEAM_MEMORY_TOOLS.map((tool) => tool.name).join(",");
    for (const name of [
      "team_brief",
      "team_memory_write",
      "team_memory_finish",
    ]) {
      assertStringIncludes(names, name);
      assertStringIncludes(SERVER_INSTRUCTIONS, name);
    }
    assertStringIncludes(SERVER_INSTRUCTIONS, "בודקים את המקור החי");
  },
);

Deno.test("the instructions name the ad tools that need a yes first", () => {
  const names = metaAdsTools.map((tool) => tool.name).join(",");
  for (const name of ["fb_create_ad", "fb_resume"]) {
    assertStringIncludes(names, name);
    assertStringIncludes(SERVER_INSTRUCTIONS, name);
  }
});

Deno.test("the instructions name the owner's conversation tools", () => {
  for (const tool of OWNER_THREAD_TOOLS) {
    assertStringIncludes(SERVER_INSTRUCTIONS, tool.name);
  }
});
