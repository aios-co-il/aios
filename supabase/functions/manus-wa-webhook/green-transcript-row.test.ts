import { assertEquals } from "jsr:@std/assert@1";
import { greenRowText } from "./green-transcript-row.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";

type Call = [string, ...Array<unknown>];

/** A client whose query builder records each call and answers `result`. */
function fakeClient(result: {
  data: { message_text: string } | null;
  error: { message: string } | null;
}) {
  const calls: Array<Call> = [];
  const builder: Record<string, (...args: Array<unknown>) => unknown> = {};
  for (const method of ["select", "eq", "order", "limit"]) {
    builder[method] = (...args: Array<unknown>) => {
      calls.push([method, ...args]);
      return builder;
    };
  }
  builder.maybeSingle = () => {
    calls.push(["maybeSingle"]);
    return Promise.resolve(result);
  };
  const sb = {
    from: (table: string) => {
      calls.push(["from", table]);
      return builder;
    },
  };
  return { sb, calls };
}

Deno.test("greenRowText (aios#1743)", async (t) => {
  await t.step(
    "looks the row up by tenant and idMessage without ordering",
    async () => {
      const { sb, calls } = fakeClient({
        data: { message_text: " 🎤 שלום " },
        error: null,
      });

      // @ts-expect-error: a stand-in with only the query builder calls used
      const text = await greenRowText(sb, TENANT, "BAE5ABC");

      assertEquals(text, "🎤 שלום");
      assertEquals(calls, [
        ["from", "chat_messages"],
        ["select", "message_text"],
        ["eq", "tenant_id", TENANT],
        ["eq", "raw_provider_data->>idMessage", "BAE5ABC"],
        ["eq", "provider", "green_api"],
        ["limit", 1],
        ["maybeSingle"],
      ]);
    },
  );

  await t.step("answers empty while the row is not stored yet", async () => {
    const { sb } = fakeClient({ data: null, error: null });

    // @ts-expect-error: a stand-in with only the query builder calls used
    assertEquals(await greenRowText(sb, TENANT, "BAE5ABC"), "");
  });

  await t.step("logs a failed read and answers empty", async () => {
    const { sb } = fakeClient({
      data: null,
      error: { message: "canceling statement due to statement timeout" },
    });
    const logged: Array<unknown> = [];
    const original = console.error;
    console.error = (...args: Array<unknown>) => logged.push(args.join(" "));
    try {
      // @ts-expect-error: a stand-in with only the query builder calls used
      assertEquals(await greenRowText(sb, TENANT, "BAE5ABC"), "");
    } finally {
      console.error = original;
    }

    assertEquals(logged.length, 1);
  });
});
