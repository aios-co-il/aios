import { FakeTime } from "jsr:@std/testing@1/time";
import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import {
  callRunFunction,
  SERVICE_KEY,
  TENANT_A,
} from "../_shared/agent-runs/run-wrapper.test-fixture.ts";

const EVAL = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const AGENT = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

/** Run the real eval endpoint with its tenant-scoped dataset and a fake judge. */
async function evaluate(dataset: unknown, prompts: Array<string> = []) {
  using time = new FakeTime();
  void time;

  return await callRunFunction(
    new URL("./index.ts", import.meta.url),
    {
      agent_evals: [
        { id: EVAL, tenant_id: TENANT_A, agent_id: AGENT, dataset },
      ],
    },
    { token: SERVICE_KEY, body: { tenant_id: TENANT_A, eval_id: EVAL } },
    (_url, body) => {
      prompts.push(JSON.stringify(body));
      return Response.json({
        choices: [
          { message: { content: '{"score":100,"reasoning":"match"}' } },
        ],
      });
    },
  );
}

Deno.test(
  "evaluation rejects a malformed case before creating a run or invoking the agent",
  async () => {
    const result = await evaluate([{ input: "valid" }, { input: 42 }]);
    assertEquals(result.status, 400);
    assertEquals(result.writes, []);
    assertEquals(result.started, []);
  },
);

Deno.test(
  "evaluation judge receives serialized structured and falsy expectations",
  async () => {
    const prompts: Array<string> = [];
    const result = await evaluate(
      [
        { input: "question", expected: { answer: false } },
        { input: "null", expected: null },
      ],
      prompts,
    );
    assertEquals(result.status, 200);
    assertEquals(result.started.length, 2);
    assertStringIncludes(prompts[0], "answer");
    assertStringIncludes(prompts[0], "false");
    assertEquals(prompts[0].includes("[object Object]"), false);
    assertStringIncludes(prompts[1], "null");
  },
);
