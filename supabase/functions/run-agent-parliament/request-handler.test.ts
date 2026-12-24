import { FakeTime } from "jsr:@std/testing@1/time";
import { assertEquals } from "jsr:@std/assert@1";
import {
  callRunFunction,
  SERVICE_KEY,
  TENANT_A,
  TENANT_B,
  TOKEN_A,
} from "../_shared/agent-runs/run-wrapper.test-fixture.ts";

/** Exercise Parliament's real caller and request gates with no configured Carmen. */
function callParliament(body: unknown, token: string = TOKEN_A) {
  return callRunFunction(
    new URL("./index.ts", import.meta.url),
    {},
    { token, body },
  );
}

Deno.test(
  "Parliament rejects malformed routing fields before table access",
  async () => {
    using time = new FakeTime();
    void time;

    const result = await callParliament({
      tenant_id: TENANT_A,
      brain_route_id: 42,
      content: "question",
    });

    assertEquals(result.status, 400);
    assertEquals(result.reply, { error: "Invalid request" });
    assertEquals(result.reads, []);
    assertEquals(result.writes, []);
  },
);

Deno.test(
  "Parliament keeps tenant whitespace normalization and nullable route compatibility",
  async () => {
    using time = new FakeTime();
    void time;

    const result = await callParliament({
      tenant_id: ` ${TENANT_A} `,
      brain_route_id: null,
      content: "question",
    });

    assertEquals(result.status, 400);
    assertEquals(result.reply, { error: "No Carmen agent" });
    assertEquals(result.reads.includes("tenant_users"), true);
    assertEquals(result.writes, []);
  },
);

Deno.test(
  "Parliament still requires a user caller and their tenant membership",
  async () => {
    using time = new FakeTime();
    void time;

    const service = await callParliament("{bad json", SERVICE_KEY);

    assertEquals(service.status, 401);
    assertEquals(service.reads, []);
    const foreign = await callParliament({
      tenant_id: TENANT_B,
      content: "question",
    });

    assertEquals(foreign.status, 403);
    assertEquals(foreign.writes, []);
  },
);

Deno.test(
  "invalid JSON diagnostics do not echo the request contents",
  async () => {
    using time = new FakeTime();
    void time;

    const warnings: Array<string> = [];
    const saved = console.warn;
    console.warn = (...parts: Array<unknown>) => {
      warnings.push(
        parts
          .map((part) => (part instanceof Error ? part.message : String(part)))
          .join(" "),
      );
    };
    try {
      const result = await callParliament("private-request-marker");

      assertEquals(result.status, 400);
      assertEquals(
        warnings.some((warning) => warning.includes("private")),
        false,
      );
    } finally {
      console.warn = saved;
    }
  },
);
