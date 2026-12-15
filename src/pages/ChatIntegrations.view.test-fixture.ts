import type {
  RecordedReply,
  RecordedRequest,
} from "@/components/integration-settings/recordedSupabase.test-fixture";

export const manyChatRow = {
  id: "mc-1",
  user_id: null,
  is_active: true,
  api_key: "k",
};

const rows: Record<string, unknown> = {
  manychat: manyChatRow,
  green_api: { id: "ga-1", user_id: "user-1", is_active: false, api_key: "k" },
  manus_wa: { id: "mw-1", user_id: "user-1", is_active: false, api_key: null },
  meta_whatsapp: { id: "meta-1", user_id: "user-2", is_active: true },
};

export const groups = [
  {
    id: "g1",
    group_name: "Sales",
    is_blocked: false,
    agencies: { name: "Agency A" },
    description: "deals",
    invite_link: "https://chat.whatsapp.com/abc",
  },
  { id: "g2", group_name: "Old", is_blocked: true, agencies: null },
];

/** Answer the page's reads; writes answer an empty list. */
export function chatIntegrationsResponder(
  request: RecordedRequest,
): RecordedReply {
  const { path, method } = request;
  if (method !== "GET") {
    return { body: [] };
  }
  const type = /integration_type=eq\.(\w+)/.exec(path)?.[1];
  if (
    path.startsWith("/rest/v1/tenant_integrations") &&
    path.includes("id=in.")
  ) {
    return {
      body: [{ id: "shared-1", user_id: "owner-1", is_active: true }],
    };
  }
  if (type && path.startsWith("/rest/v1/tenant_integrations")) {
    return { body: rows[type] ? [rows[type]] : [] };
  }
  if (path.startsWith("/rest/v1/integration_user_permissions")) {
    return { body: [{ integration_id: "shared-1" }] };
  }
  if (path.startsWith("/rest/v1/profiles")) {
    return { body: [{ id: "owner-1", full_name: "Owner One", email: null }] };
  }
  if (path.startsWith("/rest/v1/whatsapp_groups")) {
    return { body: groups };
  }
  return { body: [] };
}
