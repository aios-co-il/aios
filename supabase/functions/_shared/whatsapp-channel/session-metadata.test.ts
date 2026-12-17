import { assertEquals } from "jsr:@std/assert@1";
import { whatsAppReplyText } from "../agent-channel/whatsapp-direct-logic.ts";
import { whatsAppAgentLabel } from "./session-metadata.ts";

Deno.test("whatsAppAgentLabel", async (t) => {
  await t.step(
    "a project route's Hebrew name labels its reply, not its Latin label",
    () => {
      const metadata = {
        whatsapp_agent: { display_label: "CTO", reply_label: "סי טי או" },
      };
      const label = whatsAppAgentLabel(metadata);
      assertEquals(label, "סי טי או");
      assertEquals(
        whatsAppReplyText("grok", "All good", label),
        "סי טי או:\nAll good",
      );
    },
  );

  await t.step(
    "a session without a reply label keeps its display label",
    () => {
      assertEquals(
        whatsAppAgentLabel({ whatsapp_agent: { display_label: "לילו" } }),
        "לילו",
      );
      assertEquals(
        whatsAppAgentLabel({
          whatsapp_agent: { display_label: "CTO", reply_label: null },
        }),
        "CTO",
      );
      assertEquals(whatsAppAgentLabel(null), null);
    },
  );
});
