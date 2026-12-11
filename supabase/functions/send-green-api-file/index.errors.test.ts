// Characterization of send-green-api-file's error answers: Green API
// refusals and timeouts, a failed chat row and a failed database read.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import { send, TENANT, userSend } from "./recorded.test-fixture.ts";
import {
  external,
  rest,
  type Route,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const PHONE = { tenantId: TENANT, phoneNumber: "050-1234567" };

Deno.test("send-green-api-file error answers", async (t) => {
  await t.step("answers 500 when Green API refuses", async () => {
    await assertSnapshot(
      t,
      await send([
        external("api.green-api.com", new Status(400, { error: "bad" })),
        ...userSend(),
      ]),
    );
  });

  await t.step("answers 500 when Green API refuses a voice", async () => {
    await assertSnapshot(
      t,
      await send(
        [
          external("api.green-api.com", new Status(400, { error: "bad" })),
          ...userSend(),
        ],
        { fields: { ...PHONE, fileType: "voice" } },
      ),
    );
  });

  await t.step("answers 504 when Green API times out", async () => {
    await assertSnapshot(
      t,
      await send([
        greenThrows(new DOMException("signal timed out", "TimeoutError")),
        ...userSend(),
      ]),
    );
  });

  await t.step("answers 500 on another network error", async () => {
    await assertSnapshot(
      t,
      await send([
        greenThrows(new TypeError("connection reset")),
        ...userSend(),
      ]),
    );
  });

  await t.step("still succeeds when the chat row fails", async () => {
    await assertSnapshot(
      t,
      await send([
        rest("POST", "chat_messages", new Status(500, { message: "x" })),
        ...userSend(),
      ]),
    );
  });

  await t.step("still succeeds when a voice chat row fails", async () => {
    await assertSnapshot(
      t,
      await send(
        [
          rest("POST", "chat_messages", new Status(500, { message: "x" })),
          ...userSend(),
        ],
        { fields: { ...PHONE, fileType: "voice" } },
      ),
    );
  });

  await t.step("answers 500 when a database read throws", async () => {
    await assertSnapshot(
      t,
      await send([
        rest("GET", "tenant_users", new Status(500, { message: "db down" })),
        ...userSend(),
      ]),
    );
  });
});

/** A route that makes the Green API call throw the error. */
function greenThrows(error: Error): Route {
  return (call) => {
    if (call.url.includes("api.green-api.com")) {
      throw error;
    }
    return undefined;
  };
}
