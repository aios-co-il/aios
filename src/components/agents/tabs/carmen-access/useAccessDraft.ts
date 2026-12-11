import { useEffect, useState } from "react";
import type { PrivatePhoneRow } from "@/lib/carmenPrivatePhoneAllowlist";
import type { ClientGroupRow } from "./types";
import type { ConversationAccessQueries } from "./useConversationAccessQueries";

export type AccessDraft = ReturnType<typeof useAccessDraft>;

/**
 * The tab's unsaved edits, refilled from the stored policy, phones and client
 * links whenever those reload (phones only while the user has not edited them).
 */
export function useAccessDraft(data: ConversationAccessQueries) {
  const {
    policy,
    policyLoading,
    automationLoading,
    mergedPhones,
    manusGroupIdSet,
    clientGroupAccess,
  } = data;
  const [phones, setPhones] = useState<Array<PrivatePhoneRow>>([]);
  const [phonesDirty, setPhonesDirty] = useState(false);
  const [groupIds, setGroupIds] = useState<Array<string>>([]);
  const [requireDirect, setRequireDirect] = useState(true);
  const [openMemberGroups, setOpenMemberGroups] = useState(false);
  const [denyMessage, setDenyMessage] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [clientRows, setClientRows] = useState<Array<ClientGroupRow>>([]);

  useEffect(() => {
    if (policyLoading || automationLoading) {
      return;
    }
    if (!phonesDirty) {
      setPhones(mergedPhones);
    }
  }, [mergedPhones, policyLoading, automationLoading, phonesDirty]);

  useEffect(() => {
    if (!policy) {
      return;
    }
    const savedGroups: Array<string> = Array.isArray(policy.allowed_group_ids)
      ? policy.allowed_group_ids
      : [];
    setGroupIds(savedGroups);
    setRequireDirect(policy.require_direct_address !== false);
    setOpenMemberGroups(!!policy.open_member_groups);
    setDenyMessage(policy.deny_message_he || "");
  }, [policy?.id, policy?.updated_at]);

  // Drop saved group selections that are not Manus-connected once the list loads.
  useEffect(() => {
    if (manusGroupIdSet.size === 0) {
      return;
    }
    setGroupIds((prev) => {
      const filtered = prev.filter((id) => manusGroupIdSet.has(id));
      return filtered.length === prev.length ? prev : filtered;
    });
  }, [manusGroupIdSet]);

  useEffect(() => {
    if (clientGroupAccess) {
      setClientRows(clientGroupAccess);
    }
  }, [clientGroupAccess]);

  return {
    phones,
    setPhones,
    phonesDirty,
    setPhonesDirty,
    groupIds,
    setGroupIds,
    requireDirect,
    setRequireDirect,
    openMemberGroups,
    setOpenMemberGroups,
    denyMessage,
    setDenyMessage,
    newPhone,
    setNewPhone,
    clientRows,
    setClientRows,
  };
}
