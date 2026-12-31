import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { pinFiles } from "../approvals/pin-files.ts";
import { executorClient } from "./executor-client.test-fixture.ts";
import { executeSendMessage } from "./send-message.ts";

const ID = "11111111-1111-4111-8111-111111111111";
const ADDRESS = "https://example.supabase.co/storage/v1/object/carmen-media/";

function upload(name: string, tenant = "t1"): string {
  return `agent-uploads/${tenant}/${ID}/${name}`;
}

/** An MCP call where every upload has this size and the RPC gives this reply. */
function mcp(
  size = 1000,
  open: Array<{ id: string }> = [],
  reply: Record<string, string> = {
    status: "queued",
    chat_id: "972501234567",
  },
) {
  const f = executorClient(
    (request) => {
      const { pathname } = new URL(request.url);
      if (pathname.includes("/object/sign/")) {
        return { signedURL: `${pathname.split("/v1")[1]}?token=t` };
      }
      if (pathname.endsWith("/claude_send_as_log")) {
        return open;
      }
      return pathname.includes("/storage/") ? { size, name: "x" } : reply;
    },
    200,
    { surface: "agent_direct" },
  );
  return {
    ...f,
    sends: () => f.calls.filter((call) => call.url.includes("/rpc/")),
  };
}

function phone(files: unknown) {
  return {
    contact_type: "phone" as const,
    contact_id: "0501234567",
    message_text: "עדכון",
    files,
  };
}

Deno.test(
  "the files go to the RPC in order, by an address that stays",
  async () => {
    const f = mcp();
    const names = ["1.png", "2.png", "3.png", "4.png", "5.png"];
    const result = await executeSendMessage(
      phone(names.map((name) => upload(name))),
      f.context,
    );
    assertEquals(f.sends()[0].body, {
      p_recipient: "0501234567",
      p_content: "עדכון",
      p_files: names.map((name) => ADDRESS + upload(name)),
      p_requested_by: "aios-mcp",
    });
    assertEquals((result as { files?: number }).files, 5);
  },
);

Deno.test("a blocked repeat doesn't say its files are going out", async () => {
  const f = mcp(1000, [], { status: "duplicate", log_id: ID });
  const result = (await executeSendMessage(
    phone([upload("a.png")]),
    f.context,
  )) as Record<string, unknown>;
  assertEquals([result.status, result.log_id], ["duplicate", ID]);
  assertEquals(result.files, undefined);
  assertStringIncludes(String(result.note), "Nothing was sent now");
});

Deno.test("a file that can't be sent stops the whole send", async () => {
  for (const [files, size] of [
    [[upload("a.png", "t2")], 1000],
    [["https://cdn.test/a.png"], 1000],
    [Array(7).fill(upload("a.png")), 1000],
    ["a.png", 1000],
    [[upload("a.png")], 0],
    [[upload("a.png")], 17 * 1024 * 1024],
  ] as const) {
    const f = mcp(size);
    const result = await executeSendMessage(phone(files), f.context);
    assertStringIncludes(
      String((result as { error?: string }).error),
      "Nothing was sent",
    );
    assertEquals(f.sends(), []);
  }
});

Deno.test("a second send with files waits for the open one", async () => {
  const f = mcp(1000, [{ id: ID }]);
  const waiting = await executeSendMessage(phone([upload("a.png")]), f.context);
  assertStringIncludes(
    String((waiting as { error?: string }).error),
    "still going out",
  );
  assertEquals(f.sends(), []);
  const read = f.calls.find((call) => call.url.includes("claude_send_as_log"));
  assertStringIncludes(read?.url ?? "", "tenant_id=eq.t1");

  await executeSendMessage(phone([]), f.context);
  await executeSendMessage(phone([upload("a.png")]), {
    ...f.context,
    approval: { approvalId: ID },
  });
  assertEquals(f.sends().length, 2);
});

Deno.test("a lead or client send refuses files before any lookup", async () => {
  for (const contact_type of ["lead", "client"] as const) {
    const f = mcp();
    const result = await executeSendMessage(
      { ...phone([upload("a.png")]), contact_type },
      f.context,
    );
    assertEquals((result as { success?: boolean }).success, false);
    assertEquals(f.calls, []);
  }
});

Deno.test(
  "a queued send shows links and still sends the same uploads",
  async () => {
    const f = mcp();
    const pinned = await pinFiles(
      f.context.supabase,
      "t1",
      "send_message",
      phone([upload("a.png")]),
    );
    if ("error" in pinned) {
      throw new Error(pinned.error);
    }
    const files = pinned.args.files as Array<string>;
    assertStringIncludes(
      files[0],
      "/object/sign/carmen-media/agent-uploads/t1/",
    );

    await executeSendMessage(phone(files), f.context);
    assertEquals((f.sends()[0].body as { p_files: unknown }).p_files, [
      ADDRESS + upload("a.png"),
    ]);
  },
);
