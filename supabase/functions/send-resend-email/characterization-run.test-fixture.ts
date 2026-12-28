// Runs one send-resend-email scenario on a recording fetch.
import { loadServedHandler } from "../_shared/client-send/served-handler.ts";
import type { Scenario } from "./characterization-scenarios.test-fixture.ts";

export type ProviderCall = { method: string; path: string; body: unknown };

/** Console lines as text; returns the restorer. */
export function captureConsole(out: Array<string>): () => void {
  const orig = { error: console.error, log: console.log, warn: console.warn };
  const text = (x: unknown) =>
    x instanceof Error
      ? x.message
      : typeof x === "object"
        ? JSON.stringify(x)
        : String(x);
  console.error =
    console.log =
    console.warn =
      (...a: Array<unknown>) => out.push(a.map(text).join(" "));
  return () => Object.assign(console, orig);
}

const handlerP = loadServedHandler(new URL("./index.ts", import.meta.url));

/** One scenario through the served handler with a recording Resend fetch. */
export async function runScenario(s: Scenario): Promise<{
  status: number;
  body: string;
  provider: Array<ProviderCall>;
  console: Array<string>;
}> {
  const handler = await handlerP;
  const provider: Array<ProviderCall> = [];
  const consoleOut: Array<string> = [];
  const restoreLog = captureConsole(consoleOut);
  const savedFetch = globalThis.fetch;
  const envKeys = [
    "RESEND_API_KEY",
    "SUPABASE_URL",
    "RESEND_FROM_EMAIL",
    "RESEND_FROM_NAME",
  ] as const;
  const savedEnv = Object.fromEntries(
    envKeys.map((k) => [k, Deno.env.get(k) ?? null]),
  );
  for (const [k, v] of Object.entries(s.env)) {
    if (v === null || v === undefined) {
      Deno.env.delete(k);
    } else {
      Deno.env.set(k, String(v));
    }
  }
  globalThis.fetch = async (input, init) => {
    const call = new Request(input, init);
    const url = new URL(call.url);
    provider.push({
      method: call.method,
      path: url.href,
      body: await readBody(call),
    });
    if (url.hostname === "api.resend.com") {
      return new Response(JSON.stringify(s.resendJson), {
        status: s.resendStatus,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response("unexpected fetch", { status: 599 });
  };
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (s.auth) {
    headers.Authorization = s.auth;
  }
  const req = new Request("http://fn.test/", {
    method: s.method ?? "POST",
    headers,
    body:
      s.method === "OPTIONS"
        ? null
        : s.rawBody !== undefined
          ? s.rawBody
          : JSON.stringify(s.body ?? {}),
  });
  try {
    const res = await handler(req);
    const body = await res.text();
    return { status: res.status, body, provider, console: consoleOut };
  } finally {
    restoreLog();
    globalThis.fetch = savedFetch;
    for (const k of envKeys) {
      const v = savedEnv[k];
      if (v === null) {
        Deno.env.delete(k);
      } else {
        Deno.env.set(k, v);
      }
    }
  }
}

async function readBody(call: Request): Promise<unknown> {
  const text = await call.text();
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return text;
  }
}
