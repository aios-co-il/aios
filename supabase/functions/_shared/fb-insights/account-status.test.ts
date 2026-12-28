import { assertEquals } from "jsr:@std/assert@1";

import { fetchAccountStatus } from "./account-status.ts";

const cases = [
  {
    name: "a known reason code gets its label",
    meta: { account_status: 2, disable_reason: 3 },
    expected: { status: "disabled", disableReason: "סיכון בתשלום" },
  },
  {
    name: "a reason code Meta added later stays readable",
    meta: { account_status: 2, disable_reason: 99 },
    expected: { status: "disabled", disableReason: "קוד 99 של מטא" },
  },
  {
    name: "code 0 means Meta gives no reason",
    meta: { account_status: 3, disable_reason: 0 },
    expected: { status: "unsettled", disableReason: null },
  },
  {
    name: "an answer without a status reads as active",
    meta: { error: { message: "down" } },
    expected: { status: "active", disableReason: null },
  },
];

for (const { name, meta, expected } of cases) {
  Deno.test(name, async () => {
    const realFetch = globalThis.fetch;
    globalThis.fetch = () => Promise.resolve(Response.json(meta));
    try {
      assertEquals(await fetchAccountStatus("act_1", "token"), expected);
    } finally {
      globalThis.fetch = realFetch;
    }
  });
}
