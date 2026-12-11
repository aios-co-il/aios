import type { Tables } from "@/integrations/supabase/types";
import type { PrivatePhoneRow } from "@/lib/carmenPrivatePhoneAllowlist";

/** One client ↔ WhatsApp group link as the tab edits it before saving. */
export type ClientGroupRow = {
  id?: string;
  client_id: string;
  agency_id?: string | null;
  whatsapp_group_id: string;
  allow_client_contacts: boolean;
  allow_assigned_campaigners: boolean;
  info_boundary: Tables<"carmen_client_group_access">["info_boundary"];
};

/** The policy fields one save writes to `carmen_access_policies`. */
export type AccessPolicyDraft = {
  phones: Array<PrivatePhoneRow>;
  groupIds: Array<string>;
  requireDirect: boolean;
  openMemberGroups: boolean;
  denyMessage: string;
};
