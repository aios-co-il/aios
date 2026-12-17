import { assertEquals } from "jsr:@std/assert@1";

import {
  describeFetchFailureForLog,
  urlForSafeLog,
} from "./fetch-error-log.ts";

Deno.test("urlForSafeLog strips query tokens from signed URLs", () => {
  assertEquals(
    urlForSafeLog(
      "https://recall.test/transcript/abc?token=super-secret&X-Amz-Signature=deadbeef",
    ),
    "recall.test/transcript/abc",
  );
});

Deno.test("describeFetchFailureForLog never echoes raw URL or tokens", () => {
  const signed = "https://recall.test/v1/bots/x/media?token=leak-me-not";
  const err = new TypeError(
    `error sending request for url (${signed}): connection error`,
  );
  const outcome = describeFetchFailureForLog(err, signed);
  assertEquals(outcome.includes("leak-me-not"), false);
  assertEquals(outcome.includes("token="), false);
  assertEquals(outcome, "fetch_error:TypeError:recall.test/v1/bots/x/media");
});
