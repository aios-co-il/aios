import {
  useLayoutEffect,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from "react";
import { skipToken, useQuery } from "@tanstack/react-query";

import { fetchMineTaskIdentity } from "@/lib/mineTaskIdentity";

import type { TaskFilterState } from "../TaskFiltersDialog";

interface MineIdentityOptions {
  boardUserId: string | null;
  tenantId: string | null | undefined;
  crossTenantAgencyIds: Array<string>;
  isViewingAs: boolean;
  viewAsUserId: string | null | undefined;
  isOwner: boolean;
  isSuperAdmin: boolean;
  effectiveCampaignerFilter: string;
  appliedOwnerBoardDefaultRef: MutableRefObject<boolean>;
  setFilters: Dispatch<SetStateAction<TaskFilterState>>;
}

/**
 * Resolves every campaigner row and sales person that represents the board's
 * user for the "mine" queue, and moves owners without a linked staff row to
 * the whole team once.
 */
export function useMineIdentity({
  boardUserId,
  tenantId,
  crossTenantAgencyIds,
  isViewingAs,
  viewAsUserId,
  isOwner,
  isSuperAdmin,
  effectiveCampaignerFilter,
  appliedOwnerBoardDefaultRef,
  setFilters,
}: MineIdentityOptions) {
  const { data: mineIdentity, isSuccess: mineIdentityReady } = useQuery({
    queryKey: [
      "mine-task-identity",
      boardUserId,
      tenantId,
      crossTenantAgencyIds.join(","),
      isViewingAs,
      viewAsUserId,
    ],
    queryFn:
      boardUserId && tenantId
        ? () =>
            fetchMineTaskIdentity({
              userId: boardUserId,
              tenantId,
              crossTenantAgencyIds,
            })
        : skipToken,
  });

  const primaryCampaignerId =
    mineIdentity?.campaignerIds[0] ??
    (mineIdentity?.kind === "assigned" ? mineIdentity.campaignerId : null) ??
    null;
  const mySalesPersonId =
    mineIdentity?.kind === "assigned"
      ? (mineIdentity.salesPersonId ?? null)
      : null;

  // Owners without a linked staff row: "mine" only matches created_by and looks empty.
  // Apply once on entry — do not override when the user explicitly picks "שלי בלבד".
  useLayoutEffect(() => {
    if (isViewingAs) {
      return;
    }
    if (
      !mineIdentityReady ||
      !mineIdentity ||
      appliedOwnerBoardDefaultRef.current
    ) {
      return;
    }
    if (
      effectiveCampaignerFilter === "mine" &&
      mineIdentity.kind === "created_by" &&
      (isOwner || isSuperAdmin)
    ) {
      appliedOwnerBoardDefaultRef.current = true;
      setFilters((prev) => ({ ...prev, campaignerId: "all" }));
    }
  }, [
    mineIdentityReady,
    mineIdentity,
    isOwner,
    isSuperAdmin,
    effectiveCampaignerFilter,
    isViewingAs,
    appliedOwnerBoardDefaultRef,
    setFilters,
  ]);

  return {
    mineIdentity,
    mineIdentityReady,
    primaryCampaignerId,
    mySalesPersonId,
  };
}
