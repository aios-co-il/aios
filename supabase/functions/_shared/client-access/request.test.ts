import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database } from "../database.types.ts";
import { notifyRequester } from "./notify.ts";
import { requestClientAccess } from "./request.ts";

const ORG = "11111111-1111-4111-8111-111111111111";
const OTHER_ORG = "22222222-2222-4222-8222-222222222222";
const LOCAL_OWNER = "33333333-3333-4333-8333-333333333333";
const MULTI_OWNER = "44444444-4444-4444-8444-444444444444";

const ROW = {
  tenant_id: ORG,
  requested_name: "Typed name",
  tenant: { slug: "org" },
  client: { name: "Real name", agency: { name: "Agency" } },
  campaigner: { full_name: "Requester", phone: "0500000003" },
};

type World = {
  outcome?: string;
  /** The organizations each owner owns. */
  owned?: Record<string, Array<string>>;
};

/** Each owner's campaigner card. */
const CARDS: Record<string, { id: string; tenant: string; phone: string }> = {
  [LOCAL_OWNER]: { id: "card-1", tenant: ORG, phone: "0500000001" },
  [MULTI_OWNER]: { id: "card-2", tenant: OTHER_ORG, phone: "0500000002" },
};

/** The value of an `eq.` filter. */
function eq(url: URL, column: string): string {
  return (url.searchParams.get(column) ?? "").replace("eq.", "");
}

function answer(url: URL, world: World): unknown {
  const owned = world.owned ?? {
    [LOCAL_OWNER]: [ORG],
    [MULTI_OWNER]: [ORG, OTHER_ORG],
  };
  switch (url.pathname.replace("/rest/v1/", "")) {
    case "rpc/request_client_access":
      return { outcome: world.outcome ?? "sent", request_ids: ["r1"] };
    case "client_access_requests":
      return [ROW];
    case "user_roles":
      return eq(url, "user_id")
        ? []
        : Object.keys(CARDS).map((user_id) => ({ user_id }));
    case "tenant_users": {
      const orgs = owned[eq(url, "user_id")] ?? [];
      const tenant = eq(url, "tenant_id");
      return orgs
        .filter((id) => !tenant || id === tenant)
        .map((tenant_id) => ({ tenant_id, user_id: eq(url, "user_id") }));
    }
    case "tenant_member_phones":
      return [];
    case "profiles":
      return [{ campaigner_id: CARDS[eq(url, "id")]?.id }];
    case "campaigners": {
      const tenants = url.searchParams.get("tenant_id") ?? "";
      return Object.values(CARDS)
        .filter((c) => c.id === eq(url, "id") && tenants.includes(c.tenant))
        .map(({ phone }) => ({ phone }));
    }
    case "tenant_integrations":
      return [
        {
          id: "line",
          user_id: LOCAL_OWNER,
          integration_type: "manus_wa",
          settings: {},
        },
      ];
    case "rpc/is_super_admin":
      return false;
    default:
      throw new Error(`Unexpected request: ${url.pathname}`);
  }
}

/** A service client over `world`, and the WhatsApp messages that left. */
function setup(world: World = {}) {
  const sent: Array<{ phoneNumber: string; message: string }> = [];
  const db = createClient<Database>("https://x.supabase.co", "key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const request = new Request(input, init);
        const value = answer(new URL(request.url), world);
        const single = request.headers.get("accept")?.includes("object");
        return Promise.resolve(
          Response.json(single && Array.isArray(value) ? value[0] : value),
        );
      },
    },
  });
  function sendFetch(_input: string | URL | Request, init?: RequestInit) {
    sent.push(JSON.parse(String(init?.body)));
    return Promise.resolve(Response.json({ success: true, messageId: "m" }));
  }
  return { db, sent, sendFetch };
}

const ASK = { tenantId: ORG, userId: "user", client: { name: "Typed name" } };

describe("requestClientAccess", () => {
  it("messages every owner, also one whose card is in another organization they own", async () => {
    const { db, sent, sendFetch } = setup();

    assertEquals(await requestClientAccess(db, ASK, sendFetch), "sent");

    assertEquals(
      sent.map((message) => message.phoneNumber),
      ["972500000001", "972500000002"],
    );
    assertStringIncludes(sent[0].message, "Requester");
    assertStringIncludes(sent[0].message, "Real name (Agency)");
    assertStringIncludes(sent[0].message, "/t/org/client-access");
  });

  it("sends nothing to a card in an organization the owner doesn't own", async () => {
    const { db, sent, sendFetch } = setup({
      owned: { [LOCAL_OWNER]: [ORG], [MULTI_OWNER]: [ORG] },
    });

    await requestClientAccess(db, ASK, sendFetch);

    assertEquals(
      sent.map((message) => message.phoneNumber),
      ["972500000001"],
    );
  });

  it("messages nobody again for a request that is already open", async () => {
    const { db, sent, sendFetch } = setup({ outcome: "already_pending" });

    assertEquals(
      await requestClientAccess(db, ASK, sendFetch),
      "already_pending",
    );
    assertEquals(sent, []);
  });
});

describe("notifyRequester", () => {
  it("names the client only once the request was approved", async () => {
    const { db, sent, sendFetch } = setup();

    await notifyRequester(db, "r1", true, sendFetch);
    await notifyRequester(db, "r1", false, sendFetch);

    assertStringIncludes(sent[0].message, "Real name");
    assertStringIncludes(sent[1].message, "Typed name");
    assertEquals(sent[1].message.includes("Real name"), false);
  });
});
