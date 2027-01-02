import { assertEquals } from "jsr:@std/assert@1";
import { routeToTenantClaude } from "./whatsapp-route.ts";
import { fakeDb, message } from "./whatsapp-route.test-fixture.ts";

Deno.test(
  "a WhatsApp message goes with what its owner said elsewhere, read for its own phone",
  async () => {
    const { db, fired, threadReads } = fakeDb({
      thread: [
        { surface: "whatsapp", role: "user", content: "כבר בשיחה הזו" },
        { surface: "app", role: "user", content: "החוזה נחתם" },
        { surface: "claude", role: "assistant", content: "רשמתי" },
      ],
    });
    await routeToTenantClaude(db, message("קלוד מה פתוח?"));
    assertEquals(fired, [
      "מה שנאמר לאחרונה במקומות אחרים, לרקע בלבד:\n" +
        "המשתמש (באפליקציה): החוזה נחתם\nהתשובה (ב-Claude): רשמתי\n\nמה פתוח?",
    ]);
    assertEquals(threadReads, [
      { p_tenant_id: "org", p_user_id: "dani", p_phone: "972501234567" },
    ]);
  },
);
