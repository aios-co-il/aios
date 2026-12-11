import { supabase } from "@/integrations/supabase/client";
import { normalizePrivatePhone } from "@/lib/carmenPrivatePhoneAllowlist";
import type { AccessPolicyDraft, ClientGroupRow } from "./types";
import { pickAccessFlags } from "../../../../../supabase/functions/_shared/carmen/group-reply-level.ts";

/**
 * Upserts the agent's access policy (only Manus-connected groups are kept) and
 * copies each private phone's surfaces, escalation tier and note onto its
 * existing WhatsApp identity.
 */
export async function persistAccessPolicy(
  tenantId: string,
  agentId: string,
  manusGroupIdSet: Set<string>,
  draft: AccessPolicyDraft,
) {
  const allowedManusGroups = draft.groupIds.filter((id) =>
    manusGroupIdSet.has(id),
  );
  const payload = {
    tenant_id: tenantId,
    agent_id: agentId,
    private_phones: draft.phones.map((entry) => ({ ...entry })),
    allowed_group_ids: allowedManusGroups,
    require_direct_address: draft.requireDirect,
    open_member_groups: draft.openMemberGroups,
    deny_message_he: draft.denyMessage || null,
    updated_at: new Date().toISOString(),
  };
  const { error: pErr } = await supabase
    .from("carmen_access_policies")
    .upsert(payload, { onConflict: "tenant_id,agent_id" });
  if (pErr) {
    throw pErr;
  }

  for (const entry of draft.phones) {
    const phone = normalizePrivatePhone(entry.phone);
    if (phone.length < 9) {
      continue;
    }
    const { data: existing } = await supabase
      .from("carmen_whatsapp_identities")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("phone", phone)
      .maybeSingle();
    if (existing?.id) {
      const patch = {
        surfaces: entry.surfaces?.length
          ? entry.surfaces
          : ["whatsapp_private"],
        dev_escalation_tier: entry.dev_escalation_tier || null,
        relationship_note: entry.relationship_note?.trim() || null,
      };
      await supabase
        .from("carmen_whatsapp_identities")
        .update(patch)
        .eq("id", existing.id);
    }
  }
}

/**
 * Writes each complete client ↔ Manus group link; retries without `agency_id`
 * when the database rejects that column.
 */
export async function persistClientGroups(
  tenantId: string,
  manusGroupIdSet: Set<string>,
  clientRows: Array<ClientGroupRow>,
) {
  for (const row of clientRows) {
    if (!row.client_id || !row.whatsapp_group_id) {
      continue;
    }
    if (!manusGroupIdSet.has(row.whatsapp_group_id)) {
      continue;
    }
    const payload = {
      tenant_id: tenantId,
      client_id: row.client_id,
      agency_id: row.agency_id || null,
      whatsapp_group_id: row.whatsapp_group_id,
      ...pickAccessFlags(row),
      info_boundary: row.info_boundary,
      updated_at: new Date().toISOString(),
    };
    const write = row.id
      ? supabase
          .from("carmen_client_group_access")
          .update(payload)
          .eq("id", row.id)
      : supabase.from("carmen_client_group_access").upsert(payload, {
          onConflict: "tenant_id,client_id,whatsapp_group_id",
        });
    const { error } = await write;
    if (error && /agency_id/.test(error.message || "")) {
      const { agency_id: _agency, ...withoutAgency } = payload;
      const retry = row.id
        ? supabase
            .from("carmen_client_group_access")
            .update(withoutAgency)
            .eq("id", row.id)
        : supabase.from("carmen_client_group_access").upsert(withoutAgency, {
            onConflict: "tenant_id,client_id,whatsapp_group_id",
          });
      const { error: retryError } = await retry;
      if (retryError) {
        throw retryError;
      }
    } else if (error) {
      throw error;
    }
  }
}
