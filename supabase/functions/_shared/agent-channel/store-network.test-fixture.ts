// Fake network for store.characterization.test.ts: the direct.ts recorder
// answers Supabase REST from the scenario's rows; on top of it a scenario
// can make one table's requests throw, or turn a message insert into a
// unique-key conflict. OpenAI and its key lookup stay off the record.
import {
  recordingFetch,
  type Scenario,
} from "./direct-network.test-fixture.ts";
import { withoutOpenAI } from "./parliament-network.test-fixture.ts";

function requestKey(input: RequestInfo | URL, init?: RequestInit): string {
  const url = new URL(String(input instanceof Request ? input.url : input));
  const method =
    init?.method || (input instanceof Request ? input.method : "GET");
  return `${method} ${url.pathname.replace("/rest/v1/", "")}`;
}

/** The recording fetch with the scenario's throw and conflict rules. */
export function storeFetch(
  scenario: () => Scenario,
  log: Array<unknown>,
): typeof fetch {
  const inner = recordingFetch(scenario, log);
  return withoutOpenAI((async (
    input: RequestInfo | URL,
    init?: RequestInit,
  ) => {
    const sc = scenario();
    const key = requestKey(input, init);
    const res = await inner(input, init);
    if (sc.options?.throwKey === key) {
      throw new TypeError(`network down: ${key}`);
    }
    if (sc.options?.conflict && key === "POST ai_conversation_messages") {
      return new Response(
        JSON.stringify({ code: "23505", message: "duplicate key value" }),
        { status: 409, headers: { "content-type": "application/json" } },
      );
    }
    return res;
  }) as typeof fetch);
}
