// Characterization of the chat id send-green-api-message builds from a phone:
// the international prefix, the leading 0 and the line's country code. Each
// response and every request is pinned in a snapshot.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import { greenLine, send, TENANT, userSend } from "./recorded.test-fixture.ts";

/** A body to a phone in the tenant. */
function to(phoneNumber: string) {
  return { body: { tenantId: TENANT, phoneNumber, message: "שלום" } };
}

Deno.test("send-green-api-message chat id", async (t) => {
  for (const phone of [
    "00972501234567",
    "972501234567",
    "501234567",
    "+1 (555) 010",
  ]) {
    await t.step(`builds the chat of ${phone}`, async () => {
      await assertSnapshot(t, await send(userSend(), to(phone)));
    });
  }

  await t.step("uses the line's country code", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(
          greenLine({ settings: { instance_id: "1101", country_code: "1" } }),
        ),
        to("0555010"),
      ),
    );
  });

  await t.step("ignores a country code that is not digits", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(
          greenLine({
            settings: { instance_id: "1101", default_country_code: "+44" },
          }),
        ),
        to("0555010"),
      ),
    );
  });
  await t.step("uses the line's default country code", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(
          greenLine({
            settings: { instance_id: "1101", default_country_code: "44" },
          }),
        ),
        to("0555010"),
      ),
    );
  });

  await t.step("ignores a country code of four digits", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(
          greenLine({
            settings: { instance_id: "1101", country_code: "1234" },
          }),
        ),
        to("0555010"),
      ),
    );
  });
});
