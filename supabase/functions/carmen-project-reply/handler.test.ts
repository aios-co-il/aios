import { assertEquals } from "jsr:@std/assert@1";
import { createProjectReplyHandler } from "./handler.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { CarmenWaNotify } from "../_shared/carmen-session-identity.ts";
import type { ProjectFileStore } from "../_shared/project-routes/files.ts";

const REQUEST_ID = "11111111-2222-3333-4444-555555555555";
const SECRET = "shared-secret";

/** A WhatsApp origin as the request row stores it. */
const CHAT: CarmenWaNotify = {
  surface: "whatsapp",
  tenant_id: "tenant",
  automation_id: null,
  connection_user_id: "line-owner",
  chat_id: "972521234567@c.us",
  phone_number: "972521234567",
  is_group: false,
};

type Call = { table: string; op: string; payload?: unknown };

/**
 * A database fake for the chains the handler runs: the request row (or none), message inserts
 * and the conversation's JSON copy. Records every write.
 */
function fakeDb(request: Record<string, unknown> | null) {
  const calls: Array<Call> = [];
  let messages = 0;
  /** One query chain on a table; its result follows the last write it made. */
  function builder(table: string) {
    let op = "select";
    /** What the chain resolves to. */
    function result() {
      if (op === "insert") {
        messages += 1;
        return { data: { id: `message-${messages}` }, error: null };
      }
      if (op === "update") {
        return { data: null, error: null };
      }
      if (table === "carmen_project_requests") {
        return { data: request, error: null };
      }
      return { data: { messages: [] }, error: null };
    }
    /** Records a write and keeps the chain going. */
    function write(kind: string, payload: unknown) {
      op = kind;
      calls.push({ table, op, payload });
      return chain;
    }
    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: () => chain,
      insert: (row: unknown) => write("insert", row),
      update: (row: unknown) => write("update", row),
      maybeSingle: () => Promise.resolve(result()),
      single: () => Promise.resolve(result()),
      then: (resolve: (value: unknown) => unknown) => resolve(result()),
    };
    return chain;
  }
  const db = { from: builder } as unknown as DbClient;
  return { db, calls };
}

/** A request row with its route's label. */
function requestRow(replyWhatsapp: CarmenWaNotify | null) {
  return {
    id: REQUEST_ID,
    tenant_id: "tenant",
    conversation_id: "conversation",
    reply_whatsapp: replyWhatsapp,
    carmen_project_routes: { label: "PA", emoji: "🧭" },
  };
}

/** A POST with the shared bearer. */
function post(body: unknown, token = SECRET): Request {
  return new Request("https://x/functions/v1/carmen-project-reply", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
}

/** A storage fake that records uploads and signs each path as https://signed/<path>. */
function fakeStore() {
  const uploads: Array<{ path: string; mime: string }> = [];
  const store: ProjectFileStore = {
    download: () => Promise.reject(new Error("not used")),
    upload: (path, _bytes, mime) => {
      uploads.push({ path, mime });
      return Promise.resolve();
    },
    sign: (path) => Promise.resolve(`https://signed/${path}`),
  };
  return { store, uploads };
}

/** Serves a 4-byte PNG at any address. */
function fakeFetch(): Promise<Response> {
  return Promise.resolve(
    new Response(new Uint8Array([137, 80, 78, 71]), {
      headers: { "content-type": "image/png" },
    }),
  );
}

/** The handler over a fake database and a recording WhatsApp sender. */
function handlerWith(request: Record<string, unknown> | null, sendOk = true) {
  const { db, calls } = fakeDb(request);
  const { store, uploads } = fakeStore();
  const sends: Array<{ target: CarmenWaNotify; text: string }> = [];
  const handle = createProjectReplyHandler({
    bearerSecret: SECRET,
    serviceRoleKey: "service-key",
    createSupabase: () => db,
    sendWhatsApp: (_sb, target, text) => {
      sends.push({ target, text });
      return Promise.resolve(sendOk);
    },
    logger: { error: () => {} },
    fileStore: () => store,
    fetcher: fakeFetch,
  });
  return { handle, calls, sends, uploads };
}

/** The ai_conversation_messages rows the handler wrote. */
function messageRows(calls: Array<Call>) {
  return calls
    .filter((c) => c.table === "ai_conversation_messages" && c.op === "insert")
    .map(
      (c) =>
        c.payload as {
          role: string;
          content: string;
          metadata: Record<string, unknown>;
        },
    );
}

Deno.test("carmen-project-reply", async (t) => {
  await t.step("refuses a caller without the shared bearer", async () => {
    const { handle, calls } = handlerWith(requestRow(null));
    const res = await handle(
      post({ request_id: REQUEST_ID, content: "hi" }, "wrong"),
    );
    assertEquals(res.status, 401);
    assertEquals(calls, []);
  });

  await t.step(
    "answers 404 for an unknown request and writes nothing",
    async () => {
      const { handle, calls } = handlerWith(null);
      const res = await handle(post({ request_id: REQUEST_ID, content: "hi" }));
      assertEquals(res.status, 404);
      assertEquals(messageRows(calls), []);
    },
  );

  await t.step(
    "writes an app request's answer to its conversation only",
    async () => {
      const { handle, calls, sends } = handlerWith(requestRow(null));
      const res = await handle(
        post({ request_id: REQUEST_ID, content: "מחר פנוי" }),
      );
      assertEquals((await res.json()).whatsapp, "none");
      assertEquals(
        messageRows(calls).map((r) => [r.role, r.content]),
        [["assistant", "🧭 *PA*\nמחר פנוי"]],
      );
      assertEquals(sends, []);
    },
  );

  await t.step(
    "sends a WhatsApp request's answer back to the same chat",
    async () => {
      const { handle, sends } = handlerWith(requestRow(CHAT));
      const res = await handle(
        post({ request_id: REQUEST_ID, content: "בוצע" }),
      );
      assertEquals((await res.json()).whatsapp, "sent");
      assertEquals(sends, [{ target: CHAT, text: "🧭 *PA*\nבוצע" }]);
    },
  );

  await t.step("notes a failed WhatsApp send in the conversation", async () => {
    const { handle, calls } = handlerWith(requestRow(CHAT), false);
    const res = await handle(post({ request_id: REQUEST_ID, content: "בוצע" }));
    assertEquals((await res.json()).whatsapp, "failed");
    assertEquals(
      messageRows(calls).map((r) => r.role),
      ["assistant", "system"],
    );
  });

  await t.step(
    "keeps a picture under the answer and links it on WhatsApp",
    async () => {
      const { handle, calls, sends, uploads } = handlerWith(requestRow(CHAT));
      const res = await handle(
        post({
          request_id: REQUEST_ID,
          content: "הנה הגרף",
          files: ["https://files.example.com/photo.png"],
        }),
      );
      assertEquals((await res.json()).whatsapp, "sent");
      assertEquals(uploads.length, 1);
      assertEquals(uploads[0].mime, "image/png");
      const url = `https://signed/${uploads[0].path}`;
      const [answer] = messageRows(calls);
      assertEquals(answer.content, "🧭 *PA*\nהנה הגרף");
      assertEquals(answer.metadata.attachments, [
        { name: "photo.png", url, type: "image", size: 4 },
      ]);
      assertEquals(sends[0].text, `🧭 *PA*\nהנה הגרף\n📎 photo.png: ${url}`);
    },
  );

  await t.step("refuses files that are not up to 4 https links", async () => {
    const { handle } = handlerWith(requestRow(null));
    const link = "https://files.example.com/a.png";
    for (const files of [
      ["http://files.example.com/a.png"],
      Array(5).fill(link),
      link,
    ]) {
      const res = await handle(
        post({ request_id: REQUEST_ID, content: "hi", files }),
      );
      assertEquals(res.status, 400);
    }
  });

  await t.step("refuses a body without a request id or an answer", async () => {
    const { handle } = handlerWith(requestRow(null));
    assertEquals(
      (await handle(post({ request_id: "x", content: "hi" }))).status,
      400,
    );
    assertEquals(
      (await handle(post({ request_id: REQUEST_ID, content: " " }))).status,
      400,
    );
  });
});
