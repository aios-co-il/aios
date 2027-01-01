import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { type ClientAccessDeps, handleClientAccess } from "./handler.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const REQUEST = "22222222-2222-4222-8222-222222222222";
const ASK = { action: "request", tenant_id: TENANT, name: "New", phone: "050" };
const APPROVE = { action: "decide", request_id: REQUEST, approve: true };

/** Sends `body` with fakes and returns the answer and what the fakes saw. */
async function send(body: unknown, overrides: Partial<ClientAccessDeps> = {}) {
  const seen: Array<unknown> = [];
  const response = await handleClientAccess(
    new Request("https://x.test", {
      method: "POST",
      headers: { Authorization: "Bearer jwt" },
      body: JSON.stringify(body),
    }),
    {
      caller: () => Promise.resolve({ kind: "user", userId: "user-1" }),
      request: (ask) => {
        seen.push(ask);
        return Promise.resolve("sent");
      },
      decide: (authorization, { request_id, approve }) => {
        seen.push({ authorization, request_id, approve });
        return Promise.resolve({ data: true, error: null });
      },
      notifyRequester: (requestId, approved) => {
        seen.push({ notified: requestId, approved });
        return Promise.resolve();
      },
      ...overrides,
    },
  );
  return { status: response.status, body: await response.json(), seen };
}

describe("client-access-request", () => {
  it("asks as the signed-in person, whoever the body names", async () => {
    const { body, seen } = await send({ ...ASK, user_id: "someone-else" });

    assertEquals(body, { outcome: "sent" });
    assertEquals(seen, [
      {
        tenantId: TENANT,
        userId: "user-1",
        client: { name: "New", phone: "050", email: undefined },
      },
    ]);
  });

  it("decides with the caller's own token and tells the requester", async () => {
    const { body, seen } = await send(APPROVE);

    assertEquals(body, { decided: true });
    assertEquals(seen, [
      { authorization: "Bearer jwt", request_id: REQUEST, approve: true },
      { notified: REQUEST, approved: true },
    ]);
  });

  it("tells nobody when the request was already decided", async () => {
    const { body, seen } = await send(APPROVE, {
      decide: () => Promise.resolve({ data: false, error: null }),
    });

    assertEquals(body, { decided: false });
    assertEquals(seen, []);
  });

  it("refuses a person who may not decide", async () => {
    const { status, seen } = await send(APPROVE, {
      decide: () =>
        Promise.resolve({ data: null, error: { code: "42501", message: "x" } }),
    });

    assertEquals(status, 403);
    assertEquals(seen, []);
  });

  it("refuses a caller that is not a signed-in person", async () => {
    const service = await send(ASK, {
      caller: () => Promise.resolve({ kind: "service", userId: null }),
    });
    const nobody = await send(ASK, { caller: () => Promise.resolve(null) });

    assertEquals([service.status, nobody.status], [401, 401]);
  });

  it("refuses a body that is neither action", async () => {
    const { status } = await send({ action: "request", tenant_id: "x" });

    assertEquals(status, 400);
  });

  it("gives no reason when the request fails", async () => {
    const { status, body } = await send(ASK, {
      request: () => Promise.reject(new Error("client Secret name")),
    });

    assertEquals(status, 500);
    assertEquals(body, { error: "failed" });
  });
});
