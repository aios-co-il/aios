import { assertEquals } from "jsr:@std/assert@1";
import { getErrorMessage } from "./error-message.ts";

Deno.test(
  "error messages retain useful text without serializing arbitrary payloads",
  async (t) => {
    await t.step("reads native, database and thrown string errors", () => {
      assertEquals(
        getErrorMessage(new Error("Connection failed")),
        "Connection failed",
      );
      assertEquals(
        getErrorMessage({ message: "Permission denied", code: "42501" }),
        "Permission denied",
      );
      assertEquals(getErrorMessage("Request failed"), "Request failed");
      assertEquals(getErrorMessage({ message: "" }), "");
    });

    await t.step(
      "uses a caller fallback only when no message is available",
      () => {
        assertEquals(getErrorMessage(null, "שגיאה בשליחה"), "שגיאה בשליחה");
        assertEquals(
          getErrorMessage({ message: 42 }, "Send failed"),
          "Send failed",
        );
        assertEquals(
          getErrorMessage(new Error("Permission denied"), "Send failed"),
          "Permission denied",
        );
        assertEquals(
          getErrorMessage("Network failed", "Send failed"),
          "Network failed",
        );
        assertEquals(getErrorMessage({ message: "" }, "Send failed"), "");
      },
    );

    await t.step("uses one fallback for absent or malformed messages", () => {
      for (const value of [
        null,
        undefined,
        42,
        false,
        {},
        { message: null },
        { message: 42 },
        { message: { token: "private" } },
        { error: { message: "Nested payload" } },
      ]) {
        assertEquals(getErrorMessage(value), "Unknown error");
      }
    });
  },
);
