import { assertEquals } from "jsr:@std/assert@1";
import {
  CLIENT,
  OTHER_CLIENT,
  TENANT,
  guardDb,
} from "../client-send/fake-guard-db.ts";
import { resolveCarmenGroupIdentity } from "./group-identity.ts";

const GROUP_CHAT = "120363410431767319@g.us";
const GROUP_ROW = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CAMPAIGNER = "55555555-5555-4555-8555-555555555555";
const OWNER_USER = "66666666-6666-4666-8666-666666666666";
const CAMPAIGNER_PHONE = "972545612156";
const OWNER_PHONE = "972501112233";

type Row = Record<string, unknown>;

/** The tables of a tenant with one campaigner, one owner and one client group. */
function tables(extra: Record<string, Array<Row>> = {}) {
  return {
    whatsapp_groups: [
      { id: GROUP_ROW, tenant_id: TENANT, group_chat_id: GROUP_CHAT },
    ],
    clients: [
      { id: CLIENT, name: "Detailit" },
      { id: OTHER_CLIENT, name: "Other" },
    ],
    carmen_whatsapp_identities: [
      identity(CAMPAIGNER_PHONE, CAMPAIGNER),
      identity(OWNER_PHONE, "owner-campaigner"),
    ],
    campaigners: [
      campaigner(CAMPAIGNER, CAMPAIGNER_PHONE),
      campaigner("owner-campaigner", OWNER_PHONE),
    ],
    tenant_users: [{ tenant_id: TENANT, user_id: OWNER_USER, role: "owner" }],
    user_roles: [],
    profiles: [
      { id: OWNER_USER, full_name: "David", campaigner_id: "owner-campaigner" },
    ],
    client_team: [
      {
        campaigner_id: CAMPAIGNER,
        client_id: OTHER_CLIENT,
        clients: { name: "Other", status: "active" },
      },
    ],
    ...extra,
  };
}

/** An approved staff identity row for this phone. */
function identity(phone: string, campaignerId: string): Row {
  return {
    id: `identity-${phone}`,
    tenant_id: TENANT,
    phone,
    entity_type: "campaigner",
    entity_id: campaignerId,
    client_id: null,
    display_name: null,
    status: "approved",
    surfaces: null,
    allowed_group_ids: null,
  };
}

/** An active campaigner of the tenant. */
function campaigner(id: string, phone: string): Row {
  return { id, tenant_id: TENANT, full_name: id, phone, active: true };
}

/** The group gate's answer for this author, in a group linked to `links`. */
async function accessOf(
  phoneNumber: string,
  input: { links?: Array<string>; tables?: Record<string, Array<Row>> } = {},
) {
  const { db } = guardDb({
    tables: tables(input.tables),
    rpcs: { whatsapp_group_client_ids: () => input.links ?? [CLIENT] },
  });
  return await resolveCarmenGroupIdentity(db, {
    tenantId: TENANT,
    chatId: GROUP_CHAT,
    phoneNumber,
    senderName: null,
    allowedPhones: [],
  });
}

Deno.test("resolveCarmenGroupIdentity", async (t) => {
  await t.step(
    "refuses a campaigner in a group linked to a client only through carmen_client_group_access when that client is not theirs",
    async () => {
      // The old gate read only clients.whatsapp_group_id, found no client,
      // and let the campaigner in.
      const access = await accessOf(CAMPAIGNER_PHONE);

      assertEquals(access.allowed, false);
      if (!access.allowed) {
        assertEquals(access.reason, "campaigner_not_assigned_to_group_client");
      }
    },
  );

  await t.step(
    "admits a campaigner in a group of one of their clients, even a group of two clients",
    async () => {
      const access = await accessOf(CAMPAIGNER_PHONE, {
        links: [CLIENT, OTHER_CLIENT],
      });

      assertEquals(access.allowed, true);
    },
  );

  await t.step(
    "admits a tenant owner and returns the phone the tools identify them by",
    async () => {
      const access = await accessOf(OWNER_PHONE);

      assertEquals(access.allowed, true);
      if (access.allowed) {
        assertEquals(access.phone, OWNER_PHONE);
      }
    },
  );

  await t.step(
    "does not match an identity row by a short phone suffix",
    async () => {
      const access = await accessOf("972509996156", {
        tables: {
          carmen_whatsapp_identities: [identity("6156", CAMPAIGNER)],
        },
      });

      assertEquals(access.allowed, false);
      if (!access.allowed) {
        assertEquals(access.reason, "unknown_identity");
      }
    },
  );
});
