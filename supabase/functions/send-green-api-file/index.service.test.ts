// send-green-api-file for claude-send-as: a service-role JSON call sends a
// file by URL from the named Green line, after the same checks as an upload.
import { assertEquals } from "jsr:@std/assert@1";

import {
  GREEN_OK,
  greenLine,
  LINE,
  MEMBER,
  recipient,
  handler,
  superAdmin,
  TENANT,
  type Run,
  stableCall,
  USER,
} from "./recorded.test-fixture.ts";
import {
  recordNetwork,
  rest,
  type Route,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const BODY = {
  tenantId: TENANT,
  integrationId: LINE,
  senderUserId: USER,
  phoneNumber: "972545389381",
  fileUrl: "https://files.example.com/deck/%D7%9E%D7%A6%D7%92%D7%AA.pdf",
  sendKind: "owner_send",
  sendRef: "claude_send_as:log-1",
};

/** Green API's call rejects, as a fetch aborted by its timeout does. */
function throwing(error: Error): Route {
  return (call) => {
    if (call.url.includes("api.green-api.com")) {
      throw error;
    }
    return undefined;
  };
}

const ROUTES = [
  MEMBER,
  superAdmin(false),
  greenLine(),
  rest("POST", "rpc/tenant_can_use_integration", true),
  recipient("staff", []),
  GREEN_OK,
];

Deno.test("send-green-api-file service-role send", async (t) => {
  await t.step(
    "sends the file by URL from the named line and records it",
    async () => {
      const run = await serviceSend(ROUTES, BODY);

      assertEquals(run.status, 200);
      assertEquals(run.body, { success: true, messageId: "BAE5-1" });
      const green = run.calls.find((call) =>
        call.url.includes("api.green-api.com"),
      );
      assertEquals(
        green?.url,
        "https://api.green-api.com/waInstance1101/sendFileByUrl/green-token",
      );
      assertEquals(green?.body, {
        chatId: "972545389381@c.us",
        urlFile: BODY.fileUrl,
        fileName: "מצגת.pdf",
      });
      const row = run.calls.find(
        (call) => call.method === "POST" && call.url.includes("chat_messages"),
      );
      assertEquals(
        (row?.body as { message_text?: string })?.message_text,
        "[מסמך: מצגת.pdf]",
      );
    },
  );

  await t.step("keeps a malformed encoded name as sent", async () => {
    const run = await serviceSend(ROUTES, {
      ...BODY,
      fileUrl: "https://files.example.com/100%.pdf",
    });

    assertEquals(run.status, 200);
    const green = run.calls.find((call) =>
      call.url.includes("api.green-api.com"),
    );
    assertEquals((green?.body as { fileName?: string })?.fileName, "100%.pdf");
  });

  await t.step(
    "answers 202 when Green API does not confirm in time",
    async () => {
      const timeout = Object.assign(new Error("timed out"), {
        name: "TimeoutError",
      });
      const run = await serviceSend(
        [...ROUTES.filter((route) => route !== GREEN_OK), throwing(timeout)],
        BODY,
      );

      assertEquals(run.status, 202);
      assertEquals(
        run.calls.some((call) => call.url.includes("chat_messages")),
        false,
      );
    },
  );

  await t.step(
    "answers 202 when Green API's answer is cut off by the timeout",
    async () => {
      const cutOff = new Response(
        new ReadableStream({
          start(controller) {
            controller.error(
              Object.assign(new Error("body timed out"), {
                name: "TimeoutError",
              }),
            );
          },
        }),
        { status: 200 },
      );
      const run = await serviceSend(
        [
          ...ROUTES.filter((route) => route !== GREEN_OK),
          (call) =>
            call.url.includes("api.green-api.com") ? cutOff : undefined,
        ],
        BODY,
      );

      assertEquals(run.status, 202);
    },
  );

  await t.step("refuses a file URL that is not https", async () => {
    const run = await serviceSend(ROUTES, {
      ...BODY,
      fileUrl: "http://10.0.0.1/a.pdf",
    });

    assertEquals(run.status, 400);
    assertEquals(run.calls.length, 0);
  });

  await t.step("refuses a call that names no sender or line", async () => {
    const run = await serviceSend(ROUTES, { ...BODY, integrationId: "" });

    assertEquals(run.status, 400);
    assertEquals(run.calls.length, 0);
  });

  await t.step("refuses a sender outside the tenant", async () => {
    const run = await serviceSend(
      [superAdmin(false), ...ROUTES.filter((route) => route !== MEMBER)],
      BODY,
    );

    assertEquals(run.status, 403);
  });
});

/** Sends one service-role JSON request (claude-send-as) on the recorded network. */
async function serviceSend(
  routes: Array<Route>,
  body: Record<string, unknown>,
): Promise<Run> {
  const network = recordNetwork(routes);
  try {
    const res = await handler(
      new Request("http://fn.test/send-green-api-file", {
        method: "POST",
        headers: {
          Authorization: "Bearer service-role-key",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      }),
    );
    return {
      status: res.status,
      body: await res.json(),
      calls: network.calls.map(stableCall),
    };
  } finally {
    network.restore();
  }
}
