// Characterization of logic.ts: every export over the inputs of
// logic-cases.test-fixture.ts, hashed. The digest was measured on develop's
// logic.ts before the split into topic files, and the split gives the same one.
// deno-lint-ignore-file no-explicit-any
import { assertEquals } from "jsr:@std/assert@1";
import * as L from "./logic.ts";
import {
  CONFIGS,
  CONTEXTS,
  ORIGINS,
  PROVIDERS,
  ROUTES,
  STATES,
  TEXTS,
} from "./logic-cases.test-fixture.ts";

const EXPECTED_DIGEST =
  "eed45f0d4c4923a22ea167be10eb8183091409731b8eb5e5af625958c2e7df20";

function run(out: Array<unknown>, label: string, fn: () => unknown) {
  try {
    out.push([label, fn() ?? null]);
  } catch (e) {
    out.push([label, "throw", e instanceof Error ? e.message : String(e)]);
  }
}

Deno.test(
  "agent-channel logic: outputs match the pre-split logic.ts",
  async () => {
    const out: Array<unknown> = [["providers", L.CLOUD_DIRECT_PROVIDERS]];
    const warns: Array<string> = [];
    const warn = console.warn;
    console.warn = (...a: Array<unknown>) => warns.push(JSON.stringify(a));
    try {
      for (const p of PROVIDERS) {
        run(out, "kind", () => [
          L.isCloudDirect(p),
          L.isWorkspaceProvider(p),
          L.isParliamentSeat(p),
          L.capabilitiesForProvider(p),
          L.statusForKind(p),
          L.speakerForOrigin(p),
        ]);
        for (const url of [undefined, null, "https://x"]) {
          for (const opts of [undefined, { reused: true }, { reused: false }]) {
            run(out, "accepted", () => L.acceptedMessageFor(p, url, opts));
          }
        }
        for (const s of STATES) {
          run(out, "record1", () => L.recordParliamentAnswer(s, p, "ans", 1));
          run(out, "record2", () => L.recordParliamentAnswer(s, p, "ans", 2));
          run(out, "failed", () => L.markParliamentFailed(s, p, "err"));
          run(out, "others", () => L.otherSeatAnswers(s, p));
          run(out, "review", () => L.buildReviewPrompt(s, p));
        }
      }
      for (const t of TEXTS) {
        run(out, "ids", () => [L.extractConversationId(t), L.extractUuid(t)]);
      }
      run(out, "internal", () => L.internalStreamResult("c1"));
      run(out, "brain", () => L.brainStreamResult("c1", "smart"));
      for (const c of CONFIGS) {
        run(out, "seats", () => [
          L.parliamentSeatsFromConfig(c),
          L.parliamentRounds(c),
        ]);
      }
      for (const s of STATES) {
        run(out, "state", () => [
          L.livingSeats(s),
          L.canAdvanceToReview(s),
          L.canSynthesize(s),
          L.buildSynthesisPrompt(s),
        ]);
        for (const c of CONTEXTS) {
          run(out, "context", () => L.withParliamentContext(c, s));
        }
      }
      for (const a of ORIGINS) {
        for (const b of ORIGINS) {
          run(out, "origin", () => L.resolveCallbackOrigin(a, b));
        }
      }
      for (const r of ROUTES) {
        run(out, "route", () => L.parseBrainRoute(r));
      }
    } finally {
      console.warn = warn;
    }
    out.push(["warns", warns]);
    const bytes = new TextEncoder().encode(JSON.stringify(out));
    const hash = await crypto.subtle.digest("SHA-256", bytes);
    const digest = [...new Uint8Array(hash)]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    assertEquals(out.length, 623);
    assertEquals(digest, EXPECTED_DIGEST);
  },
);
