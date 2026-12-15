import type { Tables } from "@/integrations/supabase/types";
import type { PrivatePhoneRow } from "@/lib/carmenPrivatePhoneAllowlist";
import type { GroupAccessFlags } from "../../../../../supabase/functions/_shared/carmen/group-reply-level.ts";

/** One client ↔ WhatsApp group link as the tab edits it before saving. */
export type ClientGroupRow = GroupAccessFlags & {
  id?: string;
  client_id: string;
  agency_id?: string | null;
  whatsapp_group_id: string;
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
