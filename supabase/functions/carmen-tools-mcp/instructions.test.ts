import { assertStringIncludes } from "jsr:@std/assert@1";
import { SERVER_INSTRUCTIONS } from "./instructions.ts";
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

Deno.test("the instructions keep Lilo's client sends out of the queue", () => {
  assertStringIncludes(SERVER_INSTRUCTIONS, "client_card_send_not_direct");
  assertStringIncludes(SERVER_INSTRUCTIONS, "contact_type group");
});

Deno.test("the instructions name the meeting summary link tool", async () => {
  const { meetingSummaryLinkTools } =
    await import("../run-ai-agent/tool-schemas/meeting-summary-link.ts");
  assertStringIncludes(SERVER_INSTRUCTIONS, meetingSummaryLinkTools[0].name);
});
