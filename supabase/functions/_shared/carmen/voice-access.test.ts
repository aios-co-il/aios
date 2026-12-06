import { assertStrictEquals, assertThrows } from "jsr:@std/assert@1";
import {
  DEFAULT_TRANSCRIBE_DAILY_LIMIT,
  orgTranscribeKeyAllowed,
  orgVoiceKeyAllowed,
  transcribeClaimRefusal,
  transcribeDailyLimit,
} from "./voice-access.ts";

Deno.test("owner may use the org key on Production", () => {
  assertStrictEquals(
    orgVoiceKeyAllowed("david.castelnuovo@gmail.com", "production"),
    true,
  );
});

Deno.test("other users need a personal key on Production", () => {
  assertStrictEquals(
    orgVoiceKeyAllowed("admin@aios.test", "production"),
    false,
  );
  assertStrictEquals(orgVoiceKeyAllowed("admin@aios.test", undefined), false);
  assertStrictEquals(orgVoiceKeyAllowed("admin@aios.test", "bogus"), false);
});

Deno.test("every signed-in user may use the org key outside Production", () => {
  assertStrictEquals(orgVoiceKeyAllowed("admin@aios.test", "preview"), true);
  assertStrictEquals(orgVoiceKeyAllowed("admin@aios.test", "staging"), true);
  assertStrictEquals(orgVoiceKeyAllowed(null, "preview"), false);
});

Deno.test("every signed-in user may dictate on the org key", () => {
  assertStrictEquals(orgTranscribeKeyAllowed("admin@aios.test"), true);
  assertStrictEquals(orgTranscribeKeyAllowed(""), false);
  assertStrictEquals(orgTranscribeKeyAllowed(null), false);
});

Deno.test("a claim maps to its refusal", () => {
  assertStrictEquals(transcribeClaimRefusal("ok"), null);
  assertStrictEquals(transcribeClaimRefusal("no_tenant")?.status, 403);
  assertStrictEquals(transcribeClaimRefusal("limit")?.status, 429);
  assertThrows(() => transcribeClaimRefusal("bogus"));
  assertThrows(() => transcribeClaimRefusal(null));
});

Deno.test("the daily limit reads a positive integer or falls back", () => {
  assertStrictEquals(transcribeDailyLimit("25"), 25);
  assertStrictEquals(
    transcribeDailyLimit(undefined),
    DEFAULT_TRANSCRIBE_DAILY_LIMIT,
  );
  assertStrictEquals(transcribeDailyLimit("0"), DEFAULT_TRANSCRIBE_DAILY_LIMIT);
  assertStrictEquals(
    transcribeDailyLimit("1.5"),
    DEFAULT_TRANSCRIBE_DAILY_LIMIT,
  );
});
