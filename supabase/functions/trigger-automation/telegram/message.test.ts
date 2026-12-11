import { assertEquals } from "jsr:@std/assert@1";
import { fillTelegramTemplate, telegramChatIdOf } from "./message.ts";

Deno.test(
  "fillTelegramTemplate fills agent output, contact name and fields",
  () => {
    const config = {
      message_template:
        "{{contact_name}}: {{agent_output}} ({{status}}) {{nope}}",
    };
    fillTelegramTemplate(
      config,
      { sender_name: "Dana", status: "new" },
      { output: "done" },
    );
    assertEquals(config.message_template, "Dana: done (new) {{nope}}");
  },
);

Deno.test("telegramChatIdOf takes the incoming chat for {{chat_id}}", () => {
  assertEquals(
    telegramChatIdOf(
      { telegram_chat_id: "{{chat_id}}" },
      { telegram_chat_id: "8" },
    ),
    "8",
  );
  assertEquals(
    telegramChatIdOf({ telegram_chat_id: "12" }, { chat_id: "8" }),
    "12",
  );
});
