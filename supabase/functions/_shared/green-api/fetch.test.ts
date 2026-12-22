import { assert, assertEquals, assertRejects } from "jsr:@std/assert@1";

import { saveGreenApiSettings } from "../../configure-green-api/green-settings.ts";
import { fetchWhatsAppAvatar } from "../../green-api-webhook/green-api/api.ts";
import { greenSender } from "../../notify-team-message/send/green-sender.ts";
import { sendGreenMessage } from "../../send-green-api-message/send/green-send.ts";
import { fetchGreenApi } from "./fetch.ts";

const TOKEN = "line-api-token";
const INSTANCE = "1101000001";
const URL_WITH_TOKEN = `https://api.green-api.com/waInstance${INSTANCE}/getAvatar/${TOKEN}`;

Deno.test("fetchGreenApi", async (t) => {
  await t.step("keeps the failure's reason and drops the token", async () => {
    const error = await assertRejects(
      () => fetchGreenApi(URL_WITH_TOKEN, {}, failingFetch),
      Error,
      "connection reset",
    );

    assertNoToken(Deno.inspect(error));
    assert(error.message.includes("/getAvatar/[redacted]"));
  });

  await t.step("keeps the name callers tell a timeout by", async () => {
    const error = await assertRejects(
      () =>
        fetchGreenApi(URL_WITH_TOKEN, {}, () =>
          Promise.reject(new DOMException("Signal timed out.", "TimeoutError")),
        ),
      Error,
    );

    assertEquals(error.name, "TimeoutError");
  });

  await t.step("passes the answer through", async () => {
    const response = await fetchGreenApi(URL_WITH_TOKEN, {}, () =>
      Promise.resolve(new Response("ok")),
    );

    assertEquals(await response.text(), "ok");
  });
});

Deno.test("a failed Green API call shows no token", async (t) => {
  await t.step("in the webhook's log", async () => {
    const { logged } = await withFailingNetwork(() =>
      fetchWhatsAppAvatar(INSTANCE, TOKEN, "972500000001@c.us"),
    );

    assert(logged.includes("connection reset"));
    assertNoToken(logged);
  });

  await t.step("in a team notice's log and returned errors", async () => {
    const sender = greenSender({ instanceId: INSTANCE, apiToken: TOKEN }, "hi");
    const { logged } = await withFailingNetwork(() =>
      sender.send("972500000001@c.us", "Dana"),
    );

    assertEquals(sender.errors().length, 1);
    assertNoToken(logged + sender.errors().join());
  });

  await t.step("in the error a message send throws", async () => {
    const { result } = await withFailingNetwork(() =>
      sendGreenMessage(
        { instanceId: INSTANCE, apiToken: TOKEN },
        "972500000001@c.us",
        "hi",
        null,
      ).catch((error: unknown) => Deno.inspect(error)),
    );

    assertNoToken(String(result));
  });

  await t.step("in the settings call's log", async () => {
    const line = {
      id: "line-1",
      tenant_id: "tenant-1",
      user_id: null,
      settings: {},
      instance_id: INSTANCE,
      api_key: TOKEN,
    };
    const { result, logged } = await withFailingNetwork(() =>
      saveGreenApiSettings(
        { fetch: failingFetch, webhookUrl: () => "https://fn.test/hook" },
        line,
        "webhook-token",
      ),
    );

    assertEquals(result, false);
    assertNoToken(logged);
  });
});

Deno.test("every Green API call goes through fetchGreenApi", async () => {
  const callers: Array<string> = [];
  const unguarded: Array<string> = [];
  for await (const file of sourceFiles(new URL("../../", import.meta.url))) {
    const text = await Deno.readTextFile(file);
    const urls = text.match(/api\.green-api\.com\/waInstance\$\{/g) ?? [];
    if (urls.length === 0) {
      continue;
    }
    callers.push(file.pathname);
    if (!text.includes("fetchGreenApi(")) {
      unguarded.push(file.pathname);
    }
  }

  assert(callers.length > 0, "the scan finds the callers");
  assertEquals(unguarded, []);
});

/** Fails as Deno's fetch does, with the URL in the message and the cause. */
function failingFetch(input: string | URL | Request): Promise<Response> {
  const text = `error sending request for url (${input}): connection reset`;
  return Promise.reject(new TypeError(text, { cause: new Error(text) }));
}

/** Runs `action` while every fetch fails; returns what it logged as errors. */
async function withFailingNetwork<T>(
  action: () => Promise<T>,
): Promise<{ result: T; logged: string }> {
  const realFetch = globalThis.fetch;
  const realError = console.error;
  const logged: Array<string> = [];
  globalThis.fetch = failingFetch;
  console.error = (...args: Array<unknown>) =>
    logged.push(args.map((arg) => Deno.inspect(arg)).join(" "));

  try {
    return { result: await action(), logged: logged.join("\n") };
  } finally {
    globalThis.fetch = realFetch;
    console.error = realError;
  }
}

/** Fails when the text holds the line's token. */
function assertNoToken(text: string): void {
  assertEquals(text.includes(TOKEN), false, text);
}

/** The .ts files under a directory, tests left out. */
async function* sourceFiles(dir: URL): AsyncGenerator<URL> {
  for await (const entry of Deno.readDir(dir)) {
    if (entry.isDirectory) {
      yield* sourceFiles(new URL(`${entry.name}/`, dir));
    } else if (
      entry.name.endsWith(".ts") &&
      !/\.test(-fixture)?\.ts$/.test(entry.name)
    ) {
      yield new URL(entry.name, dir);
    }
  }
}
