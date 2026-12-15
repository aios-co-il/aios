import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { addPrivatePhones } from "@/lib/carmenPrivatePhoneAllowlist";
import { buildPolicyFromAutomation } from "@/lib/carmenAccessAutomation";
import { persistAccessPolicy, persistClientGroups } from "./accessPolicyWrites";
import type { AccessDraft } from "./useAccessDraft";
import type { ConversationAccessQueries } from "./useConversationAccessQueries";

/**
 * The tab's user actions: add the automation's phones and groups to the
 * draft, save the draft, and save then have Carmen introduce herself in the
 * approved groups.
 */
export function useAccessSave(
  tenantId: string | null | undefined,
  agentId: string,
  data: ConversationAccessQueries,
  draft: AccessDraft,
) {
  const qc = useQueryClient();
  const { policyKey, automationCfg, manusGroups, manusGroupIdSet } = data;

  const importFromAutomation = useMutation({
    mutationFn: async () => {
      if (!automationCfg) {
        throw new Error("לא נמצאה אוטומציית כרמן לייבוא");
      }
      const built = buildPolicyFromAutomation(automationCfg, manusGroups || []);
      draft.setPhonesDirty(true);
      // Adds the automation's phones and groups; nothing listed is removed.
      draft.setPhones(addPrivatePhones(draft.phones, built.phones));
      draft.setGroupIds([...new Set([...draft.groupIds, ...built.groupIds])]);
      draft.setOpenMemberGroups(
        draft.openMemberGroups || built.openMemberGroups,
      );
      toast.success("נוספו מהאוטומציה — לחץ שמור להחיל");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function persistDraft() {
    if (!tenantId) {
      throw new Error("חסר tenant");
    }
    await persistAccessPolicy(tenantId, agentId, manusGroupIdSet, {
      phones: draft.phones,
      groupIds: draft.groupIds,
      requireDirect: draft.requireDirect,
      openMemberGroups: draft.openMemberGroups,
      denyMessage: draft.denyMessage,
    });
    await persistClientGroups(tenantId, manusGroupIdSet, draft.clientRows);
  }

  const save = useMutation({
    mutationFn: persistDraft,
    onSuccess: () => {
      draft.setPhonesDirty(false);
      toast.success("הרשאות שיחה נשמרו");
      qc.invalidateQueries({ queryKey: policyKey });
      qc.invalidateQueries({ queryKey: ["carmen-identities", tenantId] });
      qc.invalidateQueries({
        queryKey: ["carmen-client-group-access", tenantId],
      });
    },
    onError: (e: Error) => toast.error(e.message || "שמירה נכשלה"),
  });

  const introduce = useMutation({
    mutationFn: async () => {
      if (!tenantId) {
        throw new Error("חסר tenant");
      }
      assertGroupsLinked(data, draft);
      await persistDraft();
      const { data: reply, error } = await supabase.functions.invoke(
        "carmen-introduce-group",
        { body: { tenantId, agentId } },
      );
      if (error) {
        throw new Error(error.message || "שליחת הקודים נכשלה");
      }
      if (reply?.error) {
        throw new Error(String(reply.error));
      }
      return reply as { groups?: number; codes?: number; reason?: string };
    },
    onSuccess: (reply) => {
      draft.setPhonesDirty(false);
      qc.invalidateQueries({ queryKey: policyKey });
      if (reply?.reason === "missing_client_or_agency") {
        toast.message("לכל קבוצה מאושרת צריך לקוח וסוכנות");
        return;
      }
      if (!reply?.codes) {
        toast.message("סמן קבוצות Manus ומספרים עם סימון קבוצה, ואז שלח שוב");
        return;
      }
      toast.success(
        `כרמן הציגה את עצמה ב-${reply.groups} קבוצות ושלחה קוד ל-${reply.codes} מספרים`,
      );
    },
    onError: (e: Error) => toast.error(e.message || "שליחת הקודים נכשלה"),
  });

  return { importFromAutomation, save, introduce };
}

/** Throws, naming the groups, when an approved group lacks a client or agency. */
function assertGroupsLinked(
  data: ConversationAccessQueries,
  draft: AccessDraft,
) {
  const selectedGroups = (data.manusGroups || []).filter(
    (group) => draft.openMemberGroups || draft.groupIds.includes(group.id),
  );
  const missing = selectedGroups.filter((group) => {
    const link = draft.clientRows.find(
      (row) => row.whatsapp_group_id === group.id,
    );
    return !link?.client_id || !link?.agency_id;
  });
  if (missing.length > 0) {
    throw new Error(
      `שייכי לקוח וסוכנות: ${missing.map((group) => group.group_name).join(", ")}`,
    );
  }
}
