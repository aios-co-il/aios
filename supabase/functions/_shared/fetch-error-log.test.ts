import { assertEquals } from "jsr:@std/assert@1";

import {
  describeFetchFailureForLog,
  logScribeHttpError,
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

Deno.test("logScribeHttpError logs status and host only", () => {
  const errors: Array<Array<unknown>> = [];
  const prev = console.error;
  console.error = (...args: Array<unknown>) => {
    errors.push(args);
  };
  try {
    logScribeHttpError(401);
    assertEquals(errors.length, 1);
    const line = errors[0].join(" ");
    assertEquals(line.includes("401"), true);
    assertEquals(line.includes("api.elevenlabs.io"), true);
    assertEquals(line.includes("super-secret"), false);
    assertEquals(line.includes("{"), false);
  } finally {
    console.error = prev;
  }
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
