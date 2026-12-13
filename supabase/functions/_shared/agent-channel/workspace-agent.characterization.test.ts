// Characterization of workspace-agent.ts: every export over 3,000 seeded
// inputs (env shapes, trigger ids, tokens, scripted trigger responses),
// hashed. The digest was taken on the file before it was split into
// workspace-agent/ and must not change.
import { assertEquals } from "jsr:@std/assert@1";
import * as ws from "./workspace-agent.ts";
import { workspaceCase } from "./workspace-agent-cases.test-fixture.ts";

const RUNS = 3000;
const EXPECTED =
  "27843cdd6b047050472ffe6e7014cd1527b5edebe6e8749bae7bccff5815ff58";

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(buf)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.test("workspace-agent.ts keeps its behaviour", async () => {
  const results: Array<string> = [];
  for (let i = 0; i < RUNS; i++) {
    const c = workspaceCase(i);
    const calls: Array<unknown> = [];
    const out = {
      creds: ws.workspaceAgentCreds(c.provider, c.env),
      key: ws.workspaceConversationKey(c.provider, "c1"),
      normalized: ws.normalizeWorkspaceTriggerId(c.triggerId),
      triggerProblem: ws.validateWorkspaceTriggerId(c.triggerId),
      tokenProblem: ws.assertWorkspaceAccessToken(c.token),
      url: ws.workspaceAgentTriggerUrl(c.triggerId),
      formatted: ws.formatWorkspaceTriggerError(c.status, c.raw),
      probe: await ws.probeWorkspaceAgent(c.provider, c.env),
      missing: ws.missingWorkspaceMessage(c.provider),
      run: await ws.triggerWorkspaceAgentRun({
        triggerId: c.triggerId,
        accessToken: c.token,
        conversationKey: "aios:codex:c1",
        input: c.input,
        idempotencyKey: "idem-1",
        includeRunStatusBeta: c.beta,
        timeoutMs: c.timeoutMs,
        fetchImpl: c.fetchFor(calls),
      }),
    };
    results.push(JSON.stringify({ i, out, calls }));
  }
  assertEquals(await sha256(results.join("\n")), EXPECTED);
});
