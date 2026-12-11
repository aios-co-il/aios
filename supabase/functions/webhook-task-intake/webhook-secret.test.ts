import { assert, assertEquals } from "jsr:@std/assert@1";

type Handler = (req: Request) => Promise<Response>;

let served: Handler | undefined;

async function servedHandler(): Promise<Handler> {
  if (served) {
    return served;
  }
  const deno = Deno as unknown as { serve: unknown };
  const realServe = deno.serve;
  deno.serve = (h: Handler) => {
    served = h;
    return {};
  };
  Deno.env.set("SUPABASE_URL", "http://127.0.0.1:1");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");
  await import("./index.ts");
  deno.serve = realServe;
  if (!served) {
    throw new Error("index.ts did not call Deno.serve");
  }
  return served;
}

function post(body: string, headers: Record<string, string> = {}) {
  return new Request("http://edge.test/webhook-task-intake", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
  });
}

async function quietly<T>(run: () => Promise<T>): Promise<T> {
  const saved = console.error;
  console.error = () => {};
  try {
    return await run();
  } finally {
    console.error = saved;
  }
}

Deno.test("a wrong or empty secret gets 401", async () => {
  Deno.env.set("WEBHOOK_TASK_INTAKE_SECRET", "s3cret");
  const handler = await servedHandler();
  for (const secret of ["bad", "s3cre", "s3cret!", ""]) {
    const res = await handler(post("{}", { "x-webhook-secret": secret }));
    assertEquals(res.status, 401, secret);
    await res.body?.cancel();
  }
});

Deno.test("a 500 does not return the error message or stack", async () => {
  Deno.env.set("WEBHOOK_TASK_INTAKE_SECRET", "s3cret");
  const handler = await servedHandler();
  const res = await quietly(() =>
    handler(post("{not json", { "x-webhook-secret": "s3cret" })),
  );
  assertEquals(res.status, 500);
  const body = await res.json();
  assertEquals(body, { success: false, error: "Internal server error" });
  assert(!("stack" in body));
});
