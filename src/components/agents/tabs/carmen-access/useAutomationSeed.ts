import { useEffect, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { mergePrivatePhoneAllowlist } from "@/lib/carmenPrivatePhoneAllowlist";
import { buildPolicyFromAutomation } from "@/lib/carmenAccessAutomation";
import { persistAccessPolicy } from "./accessPolicyWrites";
import type { AccessDraft } from "./useAccessDraft";
import type { ConversationAccessQueries } from "./useConversationAccessQueries";

/**
 * Seeds the policy from Carmen's automation, once, when it has no policy or
 * lags behind it (open groups, or phones the policy lacks).
 */
export function useAutomationSeed(
  tenantId: string | null | undefined,
  agentId: string,
  data: ConversationAccessQueries,
  draft: AccessDraft,
) {
  const qc = useQueryClient();
  const autoSyncedRef = useRef(false);
  const {
    policyKey,
    policy,
    policyLoading,
    groupsLoading,
    automationLoading,
    automationCfg,
    identities,
    manusGroups,
    manusGroupIdSet,
    policyPhones,
  } = data;

  const autoSyncFromAutomation = useMutation({
    mutationFn: async () => {
      if (!tenantId || !automationCfg) {
        return;
      }
      const built = buildPolicyFromAutomation(automationCfg, manusGroups || []);
      // Keep identity-approved private phones when seeding — never wipe the UI
      // with an empty automation-only list from a group-only trigger step.
      const phones = mergePrivatePhoneAllowlist({
        automationPhones: automationCfg.carmen_allowed_phones,
        identities,
        policyPhones: built.phones,
      });
      const next = {
        phones,
        groupIds: built.groupIds,
        requireDirect: built.requireDirectAddress,
        openMemberGroups: built.openMemberGroups,
        denyMessage: draft.denyMessage,
      };
      await persistAccessPolicy(tenantId, agentId, manusGroupIdSet, next);
      draft.setPhonesDirty(false);
      draft.setPhones(next.phones);
      draft.setGroupIds(next.groupIds);
      draft.setOpenMemberGroups(next.openMemberGroups);
      draft.setRequireDirect(next.requireDirect);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: policyKey });
      qc.invalidateQueries({ queryKey: ["carmen-identities", tenantId] });
      qc.invalidateQueries({ queryKey: ["carmen-manus-groups", tenantId] });
      toast.success("הרשאות סונכרנו אוטומטית מהאוטומציה");
    },
    onError: (e: Error) => toast.error(e.message || "סנכרון אוטומטי נכשל"),
  });

  useEffect(() => {
    if (
      autoSyncedRef.current ||
      policyLoading ||
      groupsLoading ||
      automationLoading
    ) {
      return;
    }
    if (!tenantId || !automationCfg) {
      return;
    }
    const identityPrivateCount = (identities || []).filter((id) => {
      const surfaces = Array.isArray(id.surfaces)
        ? id.surfaces
        : ["whatsapp_private", "whatsapp_group"];
      return surfaces.includes("whatsapp_private");
    }).length;
    const automationPhoneCount =
      automationCfg.carmen_allowed_phones?.length ?? 0;
    const policyPhoneCount = policyPhones.length;
    const needsSeed =
      !policy ||
      (automationCfg.carmen_open_member_groups === true &&
        !policy?.open_member_groups) ||
      (policyPhoneCount === 0 &&
        (automationPhoneCount > 0 || identityPrivateCount > 0));
    if (!needsSeed) {
      return;
    }
    autoSyncedRef.current = true;
    autoSyncFromAutomation.mutate();
  }, [
    policy,
    policyLoading,
    groupsLoading,
    automationLoading,
    automationCfg,
    identities,
    tenantId,
  ]);

  return autoSyncFromAutomation;
}
