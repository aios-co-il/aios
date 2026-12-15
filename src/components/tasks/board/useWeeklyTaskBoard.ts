import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useAgency } from "@/contexts/AgencyContext";
import { useViewAs } from "@/contexts/ViewAsContext";
import { useCrossTenantAgencyIds } from "@/hooks/useCrossTenantAgencyIds";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useUserRole } from "@/hooks/useUserRole";
import { supabase } from "@/integrations/supabase/client";
import { resolveBoardTaskAgency } from "@/lib/taskBoardAgency";

import { useOwnedAgencyShares } from "../useOwnedAgencyShares";
import { resolveBoardDateRange } from "./boardDates";
import { visibleCalendarEvents } from "./partitionBoardTasks";
import { useBoardCalendar } from "./useBoardCalendar";
import { useBoardFilterState } from "./useBoardFilterState";
import { useBoardTasks } from "./useBoardTasks";
import { useBoardUiState } from "./useBoardUiState";
import { useLinkedTask } from "./useLinkedTask";
import { useMineIdentity } from "./useMineIdentity";
import { useTaskBoardLookups } from "./useTaskBoardLookups";

/** Everything the board reads: who is looking, its filters, tasks and calendar. */
export function useWeeklyTaskBoard(linkedTaskId: string | null) {
  const { tenantId } = useCurrentTenant();
  const { user } = useCurrentUser();
  const { isViewingAs, viewAsUserId, viewAsUserName } = useViewAs();
  const boardUserId =
    isViewingAs && viewAsUserId ? viewAsUserId : (user?.id ?? null);
  const { isOwner, isSuperAdmin, userId: authenticatedUserId } = useUserRole();
  const { crossTenantAgencyIds } = useCrossTenantAgencyIds();
  const ownedAgencyShares = useOwnedAgencyShares(tenantId);
  const lookups = useTaskBoardLookups(tenantId, crossTenantAgencyIds);
  const { selectedAgency, agencies } = useAgency();
  const ui = useBoardUiState();
  const filterState = useBoardFilterState(isViewingAs, user?.id);
  const { filters, effectiveCampaignerFilter } = filterState;
  useLinkedTask(linkedTaskId, user?.id, ui);

  const { currentDate, viewMode } = ui;
  const dateRange = useMemo(
    () => resolveBoardDateRange(viewMode, currentDate),
    [currentDate, viewMode],
  );
  const mine = useMineIdentity({
    boardUserId,
    tenantId,
    crossTenantAgencyIds,
    isViewingAs,
    viewAsUserId,
    isOwner,
    isSuperAdmin,
    ...filterState,
  });
  const calendar = useBoardCalendar(tenantId, user?.id, viewMode, dateRange);
  const boardTasks = useBoardTasks({
    ...filterState,
    tenantId,
    crossTenantAgencyIds,
    ownedAgencyShares,
    agencyIds: (agencies || []).map((agency) => agency.id),
    dateRange,
    viewMode,
    campaignerFilter: effectiveCampaignerFilter,
    mineIdentity: mine.mineIdentity,
    mineIdentityReady: mine.mineIdentityReady,
    selectedAgency,
    isViewingAs,
    viewAsUserId,
    boardUserId,
  });
  const { tasks } = boardTasks;

  const filteredCalendarEvents = useMemo(
    () =>
      visibleCalendarEvents({
        calendarEvents: calendar.calendarEvents,
        tasks,
        campaignerFilter: effectiveCampaignerFilter,
        primaryCampaignerId: mine.primaryCampaignerId,
        dateRange,
      }),
    [
      calendar.calendarEvents,
      tasks,
      effectiveCampaignerFilter,
      dateRange,
      mine.primaryCampaignerId,
    ],
  );

  const { data: firstAgency } = useQuery({
    queryKey: ["first-agency", tenantId],
    queryFn: async () => {
      const { data } = await supabase
        .from("agencies")
        .select("id")
        .filter("tenant_id", "eq", tenantId)
        .limit(1)
        .single();
      return data;
    },
    enabled: !!tenantId,
  });
  const boardAgencyId = resolveBoardTaskAgency(selectedAgency, firstAgency?.id);

  return {
    tenantId,
    user,
    isViewingAs,
    viewAsUserName,
    boardUserId,
    authenticatedUserId,
    selectedAgency,
    ...lookups,
    ...ui,
    ...filterState,
    filters,
    dateRange,
    ...mine,
    ...calendar,
    ...boardTasks,
    filteredCalendarEvents,
    firstAgencyId: firstAgency?.id,
    boardAgencyId,
    canQuickAddTask: !!tenantId && !!boardAgencyId,
  };
}

export type WeeklyBoardData = ReturnType<typeof useWeeklyTaskBoard>;
