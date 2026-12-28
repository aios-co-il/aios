/** Cursor as the backup of the owner's default project (aios#1736). */
import { assert, assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import type { sendWhatsAppDirect } from "../agent-channel/whatsapp-direct.ts";
import { cursorBackupOn, cursorBacksUp } from "./cursor-backup.ts";
import { CTO, message } from "./private.test-fixture.ts";

const LILO = { ...CTO, id: "route-lilo", label: "לילו", trigger_word: "לילו" };
const TARGET = { route: LILO, content: "מה יש לי היום?", byDefault: true };
const FAILED = { status: "failed", reply: "x" } as const;
const OWNER = { ...message("מה יש לי היום?"), connectionUserId: "david" };

/** A sender that records its calls and answers as told. */
function sender(accepted: boolean) {
  const calls: Array<Parameters<typeof sendWhatsAppDirect>> = [];
  /** Records the call; the types follow the real sender. */
  function send(...args: Parameters<typeof sendWhatsAppDirect>) {
    calls.push(args);
    return Promise.resolve({
      handled: true as const,
      provider: "cursor" as const,
      ack: "",
      accepted,
    });
  }
  return { calls, send };
}

Deno.test("the backup is on unless it is switched off", () => {
  assertStrictEquals(cursorBackupOn({}), true);
  assertStrictEquals(
    cursorBackupOn({ DEFAULT_ROUTE_CURSOR_BACKUP: " OFF " }),
    false,
  );
});

Deno.test("Cursor gets what the default project could not take", async () => {
  const { calls, send } = sender(true);

  const line = await cursorBacksUp(OWNER, TARGET, FAILED, send);

  assert(line?.includes("הגיבוי"));
  const [direct, command, options] = calls[0];
  assertEquals(command, { provider: "cursor", content: TARGET.content });
  assertStrictEquals(direct.tenantId, OWNER.tenantId);
  assertStrictEquals(options?.projectRoute?.label, "לילו (גיבוי)");
  assertStrictEquals(options?.sharedMemory, true);
});

Deno.test("the owner's memory stays off another person's line", async () => {
  const { calls, send } = sender(true);

  await cursorBacksUp(message("היי"), TARGET, FAILED, send);

  assertStrictEquals(calls[0][2]?.sharedMemory, false);
});

Deno.test("Carmen answers when Cursor refuses or throws", async () => {
  const refused = await cursorBacksUp(
    OWNER,
    TARGET,
    FAILED,
    sender(false).send,
  );
  const thrown = await cursorBacksUp(OWNER, TARGET, FAILED, () =>
    Promise.reject(new Error("down")),
  );

  assertStrictEquals(refused, null);
  assertStrictEquals(thrown, null);
});

Deno.test("nothing else goes to the backup", async (t) => {
  const cases = {
    "a message the project took": [
      OWNER,
      TARGET,
      { status: "sent", reply: "" },
    ],
    "a project the owner named": [
      OWNER,
      { ...TARGET, byDefault: false },
      FAILED,
    ],
    "a picture": [{ ...OWNER, picture: {} }, TARGET, FAILED],
    "a route already on Cursor": [
      OWNER,
      { ...TARGET, route: { ...LILO, engine: "cursor" } },
      FAILED,
    ],
  } as const;
  for (const [name, [from, target, outcome]] of Object.entries(cases)) {
    await t.step(name, async () => {
      const { calls, send } = sender(true);
      assertStrictEquals(
        await cursorBacksUp(from, target, outcome, send),
        null,
      );
      assertEquals(calls, []);
    });
  }
});
