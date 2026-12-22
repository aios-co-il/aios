import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { withConsoleErrors } from "../../testing/console-errors.ts";
import { answerOrError } from "./handle-message.ts";

Deno.test("answerOrError", async (t) => {
  await t.step("passes Carmen's own result on", async () => {
    const result = await answerOrError(() =>
      Promise.resolve({ handled: true, outcome: "active" }),
    );
    assertEquals(result, { handled: true, outcome: "active" });
  });

  await t.step(
    "turns a turn that throws midway into an error verdict (❌ on the message)",
    async () => {
      const { result, logged } = await withConsoleErrors(() =>
        answerOrError(() => Promise.reject(new Error("model down"))),
      );
      assertEquals(result, { handled: true, outcome: "error" });
      assertStringIncludes(logged, "[carmen] turn failed");
    },
  );
});
