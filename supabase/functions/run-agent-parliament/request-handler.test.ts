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
