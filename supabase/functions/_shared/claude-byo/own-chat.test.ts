import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database } from "../database.types.ts";
import { fakeSupabaseHttp } from "../testing/fake-supabase-http.ts";
import { ownClaudeChat } from "./own-chat.ts";
import { daniRequest, ownChatTables } from "./own-chat.test-fixture.ts";

const URL_BASE = "https://db.test";

/** Dani's chat in `tenantId` over the fixture's rows, changed by `edit`. */
async function daniChat(
  edit: (tables: ReturnType<typeof ownChatTables>) => void = () => {},
  tenantId = "org-1",
  phone?: string,
  onRequestsRead: (tables: ReturnType<typeof ownChatTables>) => void = () => {},
) {
  const tables = ownChatTables();
  edit(tables);
  const http = fakeSupabaseHttp({ supabaseUrl: URL_BASE, tables });
  /** The fake database; `onRequestsRead` changes it after each read of the requests. */
  async function fetch(input: string | URL | Request, init?: RequestInit) {
    const request = new Request(input, init);
    const response = await http.fetch(request);
    if (request.url.includes("/tenant_claude_requests")) {
      onRequestsRead(tables);
    }
    return response;
  }
  const sb = createClient<Database>(URL_BASE, "service", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch },
  });
  return await ownClaudeChat(sb, tenantId, "dani", phone);
}

describe("ownClaudeChat", () => {
  it("is the chat the person last wrote in, spoken after a voice note", async () => {
    const chat = await daniChat((t) =>
      t.tenant_claude_requests.push(daniRequest()),
    );

    assertEquals(chat, {
      integrationId: "line-dani",
      phone: "972500000001",
      spoken: true,
    });
  });

  it("is the connection's only phone before a first message", async () => {
    assertEquals(await daniChat(), {
      integrationId: "line-dani",
      phone: "972500000001",
      spoken: false,
    });
  });

  it("is not the connection's only phone when it is another member's", async () => {
    const chat = await daniChat((t) => {
      t.tenant_member_phones.push({
        tenant_id: "org-1",
        user_id: "raya",
        phone: "972500000001",
      });
    });

    assertEquals(chat, null);
  });

  it("is the connection's only phone when an admin set it for the person", async () => {
    const chat = await daniChat((t) => {
      t.tenant_member_phones.push(
        { tenant_id: "org-1", user_id: "dani", phone: "972500000001" },
        { tenant_id: "org-2", user_id: "raya", phone: "972500000001" },
      );
    });

    assertEquals(chat?.phone, "972500000001");
  });

  it("never follows a request to a phone the route no longer allows", async () => {
    const chat = await daniChat((t) =>
      t.tenant_claude_requests.push(
        daniRequest({ chat_phone: "972509999999" }),
      ),
    );

    assertEquals(chat?.phone, "972500000001");
  });

  it("does not guess between two phones", async () => {
    const chat = await daniChat((t) => {
      t.tenant_claude_routes[0].allowed_phones = [
        "972500000001",
        "972500000003",
      ];
    });

    assertEquals(chat, null);
  });

  it("does not guess when messages from two chats are still open", async () => {
    const expires_at = "2999-01-01T00:00:00Z";
    const chat = await daniChat((t) => {
      t.tenant_claude_routes[0].allowed_phones = [
        "972500000001",
        "972500000003",
      ];
      t.tenant_claude_requests.push(
        daniRequest({ expires_at }),
        daniRequest({ expires_at, chat_phone: "972500000003" }),
      );
    });

    assertEquals(chat, null);
  });

  it("does not guess when the other chat writes during the lookup", async () => {
    const expires_at = "2999-01-01T00:00:00Z";
    const chat = await daniChat(
      (t) => {
        t.tenant_claude_routes[0].allowed_phones = [
          "972500000001",
          "972500000003",
        ];
        t.tenant_claude_requests.push(daniRequest({ expires_at }));
      },
      "org-1",
      undefined,
      (t) => {
        t.tenant_claude_requests.unshift(
          daniRequest({ expires_at, chat_phone: "972500000003" }),
        );
      },
    );

    assertEquals(chat, null);
  });

  it("never answers for the phone asked about with another one", async () => {
    assertEquals(await daniChat(undefined, "org-1", "972500000003"), null);
  });

  it("keeps a foreign number's own country code", async () => {
    const chat = await daniChat((t) => {
      t.tenant_claude_routes[0].allowed_phones = ["447700900123"];
    });

    assertEquals(chat?.phone, "447700900123");
  });

  it("is null in another org, off, disconnected or after leaving", async () => {
    assertEquals(await daniChat(undefined, "org-2"), null);
    assertEquals(
      await daniChat((t) => {
        t.tenant_claude_settings[0].claude_byo_enabled = false;
      }),
      null,
    );
    assertEquals(
      await daniChat((t) => {
        t.tenant_claude_links[0].status = "disabled";
      }),
      null,
    );
    assertEquals(
      await daniChat((t) => {
        t.tenant_users.shift();
      }),
      null,
    );
  });
});
