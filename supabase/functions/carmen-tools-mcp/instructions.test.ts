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

Deno.test("the instructions say a send waits for David's approval", () => {
  assertStringIncludes(SERVER_INSTRUCTIONS, "תור האישור");
});
