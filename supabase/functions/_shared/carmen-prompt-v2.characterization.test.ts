/**
 * Characterization test for carmen-prompt-v2.ts: 400 varied prompt contexts (agents, tenants,
 * callers, memories, modes, skills) go through every public builder, and the outputs are hashed
 * into one digest. The digest was measured under Deno 2 on the module before its sections moved
 * into carmen/prompt-v2/, so any change in the text a builder returns fails this test.
 */
import { assertEquals } from "jsr:@std/assert@1";
import * as prompt from "./carmen-prompt-v2.ts";
import { promptContexts } from "./carmen-prompt-v2.characterization.test-fixture.ts";

const EXPECTED_DIGEST =
  "19d0f55ff19bfe5619d2bd38fe4a5ba1a99d1f263609a26688a5d136f4c91ec7";

function call(fn: () => unknown): string {
  try {
    return JSON.stringify(fn()) ?? "undefined";
  } catch (error) {
    return `ERR ${(error as Error).message}`;
  }
}

Deno.test(
  "carmen-prompt-v2: every builder returns the pre-split text",
  async () => {
    const out: Array<string> = [];
    for (const ctx of promptContexts()) {
      const agent = ctx.agent;
      out.push(
        call(() => prompt.buildCarmenV2SystemPrompt(ctx)),
        call(() => prompt.shouldUseV2Prompt(agent)),
        call(() => prompt.carmenIntroduction(agent.name)),
        call(() => prompt.carmenHelpsAnyone(agent.name)),
        call(() => prompt.buildV1Identity(agent, ctx.tenant, ctx.caller)),
        call(() => prompt.buildIdentity(agent, ctx.tenant, ctx.caller)),
        call(() =>
          prompt.buildWritingStyle(
            agent.writing_style,
            agent.response_length,
            ctx.isWhatsApp,
          ),
        ),
      );
    }
    const bytes = new TextEncoder().encode(out.join("\n"));
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    const digest = Array.from(hash, (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    assertEquals(digest, EXPECTED_DIGEST);
  },
);
