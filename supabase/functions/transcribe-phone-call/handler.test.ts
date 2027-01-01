import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { handlePhoneCall, type PhoneCallDeps } from "./handler.ts";

const ORG = "11111111-1111-4111-8111-111111111111";
const OTHER_ORG = "22222222-2222-4222-8222-222222222222";
const CALL = `${ORG}/app/u1/call-1798785419000.m4a`;

/** Deps of a member of ORG; `log` gets every file that was transcribed or removed. */
function deps(
  log: Array<string>,
  overrides: Partial<PhoneCallDeps> = {},
): PhoneCallDeps {
  return {
    caller: () => Promise.resolve({ id: "u1" }),
    tenantOf: (_user, requested) =>
      Promise.resolve(requested === ORG ? ORG : undefined),
    refusal: () => Promise.resolve(null),
    transcribe: (path, tenantId) => {
      log.push(`transcribe ${path} ${tenantId}`);
      return Promise.resolve("[00:00] דובר 1: שלום");
    },
    remove: (path) => {
      log.push(`remove ${path}`);
      return Promise.resolve();
    },
    ...overrides,
  };
}

function ask(body: unknown): Request {
  return new Request("https://f.test", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

Deno.test("answers the call's text and removes its file", async () => {
  const log: Array<string> = [];
  const response = await handlePhoneCall(
    ask({ tenant_id: ORG, path: CALL }),
    deps(log),
  );
  assertEquals(await response.json(), { text: "[00:00] דובר 1: שלום" });
  assertEquals(log, [`transcribe ${CALL} ${ORG}`, `remove ${CALL}`]);
});

Deno.test("touches only a call in the caller's own folder", async () => {
  for (const path of [
    `${ORG}/app/u2/call-1.m4a`,
    `${OTHER_ORG}/app/u1/call-1.m4a`,
    // A recording the user chose to keep.
    `${ORG}/app/u1/1798785419000.m4a`,
    `${ORG}/app/u1/../u2/call-1.m4a`,
    `${ORG}/meeting_bot/call-1.mp4`,
  ]) {
    const log: Array<string> = [];
    const response = await handlePhoneCall(
      ask({ tenant_id: ORG, path }),
      deps(log),
    );
    assertEquals(response.status, 403, path);
    assertEquals(log, [], path);
  }
});

Deno.test("refuses a stranger and another organization", async () => {
  const log: Array<string> = [];
  const signedOut = await handlePhoneCall(
    ask({ tenant_id: ORG, path: CALL }),
    deps(log, { caller: () => Promise.resolve(null) }),
  );
  assertEquals(signedOut.status, 401);
  const notMember = await handlePhoneCall(
    ask({ tenant_id: OTHER_ORG, path: `${OTHER_ORG}/app/u1/call-1.m4a` }),
    deps(log),
  );
  assertEquals(notMember.status, 403);
  assertEquals(log, []);
});

Deno.test("removes the file also when nothing was transcribed", async () => {
  const limited: Array<string> = [];
  const response = await handlePhoneCall(
    ask({ tenant_id: ORG, path: CALL }),
    deps(limited, {
      refusal: () =>
        Promise.resolve({ status: 429, error: "daily_limit_reached" }),
    }),
  );
  assertEquals(response.status, 429);
  assertEquals(limited, [`remove ${CALL}`]);

  const failed: Array<string> = [];
  await assertRejects(() =>
    handlePhoneCall(
      ask({ tenant_id: ORG, path: CALL }),
      deps(failed, { transcribe: () => Promise.reject(new Error("down")) }),
    ),
  );
  assertEquals(failed, [`remove ${CALL}`]);
});

Deno.test("a file that could not be removed still gives the text", async () => {
  const response = await handlePhoneCall(
    ask({ tenant_id: ORG, path: CALL }),
    deps([], { remove: () => Promise.reject(new Error("storage down")) }),
  );
  assertEquals(response.status, 200);
});
