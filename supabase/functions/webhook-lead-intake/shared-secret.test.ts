import { assert, assertEquals } from "jsr:@std/assert@1";

type Handler = (req: Request) => Promise<Response>;

let served: Handler | undefined;

async function servedHandler(): Promise<Handler> {
  if (served) {
    return served;
  }
  const deno = Deno as unknown as { serve: unknown };
  const realServe = deno.serve;
  let handler: Handler | undefined;
  deno.serve = (h: Handler) => {
    handler = h;
    return {};
  };
  Deno.env.set("SUPABASE_URL", "http://127.0.0.1:1");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");
  await import("./index.ts");
  deno.serve = realServe;
  if (!handler) {
    throw new Error("index.ts did not call Deno.serve");
  }
  served = handler;
  return handler;
}

function post(body: string, headers: Record<string, string> = {}, query = "") {
  return new Request(`http://edge.test/webhook-lead-intake${query}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
  });
}

async function quietly<T>(run: (logs: Array<string>) => Promise<T>) {
  const logs: Array<string> = [];
  const saved = [console.warn, console.error];
  console.warn = (...a: Array<unknown>) => logs.push(`warn ${a.join(" ")}`);
  console.error = (...a: Array<unknown>) => logs.push(`error ${a.join(" ")}`);
  try {
    return await run(logs);
  } finally {
    [console.warn, console.error] = saved;
  }
}

Deno.test(
  "without a secret the request passes and a warning is logged",
  async () => {
    const handler = await servedHandler();
    Deno.env.delete("WEBHOOK_LEAD_INTAKE_SECRET");
    await quietly(async (logs) => {
      const res = await handler(post("{}"));
      assertEquals(res.status, 400); // reaches the tenant check
      await res.body?.cancel();
      assert(
        logs.some((l) => l.includes("WEBHOOK_LEAD_INTAKE_SECRET is not set")),
      );
    });
  },
);

Deno.test("with a secret, a missing or wrong one gets 401", async () => {
  const handler = await servedHandler();
  Deno.env.set("WEBHOOK_LEAD_INTAKE_SECRET", "right-secret");
  try {
    for (const req of [
      post("{}"),
      post("{}", { "x-webhook-secret": "wrong" }),
      post("{}", {}, "?secret=wrong"),
      post("{}", { "x-webhook-secret": "" }),
    ]) {
      const res = await handler(req);
      assertEquals(res.status, 401);
      await res.body?.cancel();
    }
    for (const req of [
      post("{}", { "x-webhook-secret": "right-secret" }),
      post("{}", {}, "?secret=right-secret"),
    ]) {
      const res = await quietly(() => handler(req));
      assertEquals(res.status, 400); // past the secret, at the tenant check
      await res.body?.cancel();
    }
  } finally {
    Deno.env.delete("WEBHOOK_LEAD_INTAKE_SECRET");
  }
});

Deno.test("a 500 names no internal details and no stack", async () => {
  const handler = await servedHandler();
  const res = await quietly(() => handler(post("{not json")));
  assertEquals(res.status, 500);
  assertEquals(await res.json(), {
    success: false,
    error: "Internal server error",
  });
});
