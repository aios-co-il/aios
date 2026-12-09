import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import {
  CLIENT,
  OTHER_CLIENT,
  TENANT,
  guardDb,
} from "../../_shared/client-send/fake-guard-db.ts";
import {
  intersectScopes,
  loadClientScope,
  type ClientScopeCaller,
} from "./client-scope.ts";

const CAMPAIGNER = "55555555-5555-4555-8555-555555555555";
const GROUP_CHAT = "120363410431767319@g.us";
const GROUP_ROW = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PHONE = "972545612156";

const tables = {
  client_team: [
    { campaigner_id: CAMPAIGNER, client_id: CLIENT },
    { campaigner_id: "someone-else", client_id: OTHER_CLIENT },
  ],
  whatsapp_groups: [
    { id: GROUP_ROW, tenant_id: TENANT, group_chat_id: GROUP_CHAT },
  ],
  clients: [
    { id: CLIENT, name: "Detailit" },
    { id: OTHER_CLIENT, name: "Other" },
  ],
};

/** The client scope of a tool call by this caller, over a group linked to `links`. */
async function scopeOf(
  caller: Partial<ClientScopeCaller>,
  input: { links?: Array<string>; failing?: Array<string> } = {},
) {
  const { db } = guardDb({
    tables,
    rpcs: { whatsapp_group_client_ids: () => input.links ?? [CLIENT] },
    failing: input.failing,
  });
  return await loadClientScope(db, {
    tenantId: TENANT,
    surface: "whatsapp",
    ...caller,
  });
}

describe("loadClientScope", () => {
  it("leaves a manager and an in-app caller without a phone unnarrowed", async () => {
    assertEquals(
      await scopeOf({ callerPhone: PHONE, callerRole: "owner" }),
      null,
    );
    assertEquals(
      await scopeOf({ surface: "internal_chat", callerRole: "campaigner" }),
      null,
    );
  });

  it("narrows a campaigner to their assigned clients, whatever the tool asks", async () => {
    const scope = await scopeOf({
      callerPhone: PHONE,
      callerCampaignerId: CAMPAIGNER,
      callerRole: "campaigner",
    });

    assertEquals(scope?.clientIds, [CLIENT]);
    assertEquals(scope?.includeUnassigned, true);
  });

  it("gives a WhatsApp phone that matched no staff member no client at all", async () => {
    const scope = await scopeOf({ callerPhone: PHONE });

    assertEquals(scope, {
      clientIds: [],
      includeUnassigned: false,
      reason: "unidentified",
    });
  });

  it("narrows even a manager in a client's group to that group's clients", async () => {
    const scope = await scopeOf({
      callerPhone: PHONE,
      callerRole: "owner",
      waNotify: { chat_id: GROUP_CHAT, is_group: true },
    });

    assertEquals(scope?.clientIds, [CLIENT]);
    assertEquals(scope?.includeUnassigned, false);
  });

  it("leaves a staff group alone and narrows to nothing when the group lookup fails", async () => {
    const manager = {
      callerPhone: PHONE,
      callerRole: "owner",
      waNotify: { chat_id: GROUP_CHAT, is_group: true },
    };

    assertEquals(await scopeOf(manager, { links: [] }), null);
    assertEquals(
      (await scopeOf(manager, { failing: ["whatsapp_group_client_ids"] }))
        ?.clientIds,
      [],
    );
  });

  it("gives a campaigner in another client's group nothing", async () => {
    const scope = await scopeOf(
      {
        callerPhone: PHONE,
        callerCampaignerId: CAMPAIGNER,
        callerRole: "campaigner",
        waNotify: { chat_id: GROUP_CHAT, is_group: true },
      },
      { links: [OTHER_CLIENT] },
    );

    assertEquals(scope?.clientIds, []);
    assertEquals(scope?.includeUnassigned, false);
  });
});

describe("intersectScopes", () => {
  it("keeps the clients both allow, and unassigned rows only if both do", () => {
    assertEquals(
      intersectScopes(
        { clientIds: ["a", "b"], includeUnassigned: true, reason: "x" },
        { clientIds: ["b"], includeUnassigned: false, reason: "y" },
      ),
      { clientIds: ["b"], includeUnassigned: false, reason: "x+y" },
    );
    assertEquals(intersectScopes(null, null), null);
  });
});
