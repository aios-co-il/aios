import { skipToken, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  defaultProject,
  groupProjects,
  type WorkshopListRow,
} from "@/components/workshop/workshopProjectList";
import { supabase } from "@/integrations/supabase/client";
import { clientFilterToParam } from "@/components/marketing/clientFilter";

export function useCarmenWorkshopProjectList({
  tenantId,
  clientParam,
  byClient,
  projectId,
  blank,
  viewClientId,
  updateParams,
}: {
  tenantId: string | undefined;
  clientParam: string;
  byClient: boolean;
  projectId: string | null;
  blank: boolean;
  viewClientId: string | null;
  updateParams: (
    change: (params: URLSearchParams) => void,
    options?: { replace?: boolean },
  ) => void;
}) {
  const projects = useQuery({
    queryKey: ["carmen-workshop-projects", tenantId, clientParam],
    queryFn: tenantId
      ? async (): Promise<Array<WorkshopListRow>> => {
          const { data, error } = await supabase.rpc("workshop_list_projects", {
            p_tenant_id: tenantId,
            p_client: clientParam,
          });
          if (error) {
            throw error;
          }
          return data ?? [];
        }
      : skipToken,
  });
  const rows = useMemo(() => projects.data ?? [], [projects.data]);
  const groups = useMemo(() => groupProjects(rows, byClient), [rows, byClient]);

  const selected = blank
    ? null
    : projectId
      ? (rows.find((item) => item.id === projectId) ?? null)
      : viewClientId
        ? null
        : defaultProject(rows);
  const board = selected;

  const followedFetch = useRef<string | null>(null);
  const [following, setFollowing] = useState<string | null>(null);
  const openProjectId = useRef(projectId);
  openProjectId.current = projectId;

  useEffect(() => {
    if (!tenantId || !projectId || !projects.isSuccess || projects.isFetching) {
      return;
    }
    if (rows.some((row) => row.id === projectId)) {
      return;
    }
    const fetchKey = `${projectId}:${clientParam}:${projects.dataUpdatedAt}`;
    if (followedFetch.current === fetchKey) {
      return;
    }
    followedFetch.current = fetchKey;
    setFollowing(projectId);
    void (async () => {
      const { data } = await supabase
        .from("marketing_work_items")
        .select("client_id")
        .eq("id", projectId)
        .eq("tenant_id", tenantId)
        .neq("status", "archived")
        .maybeSingle();
      setFollowing((current) => (current === projectId ? null : current));
      if (!data || openProjectId.current !== projectId) {
        return;
      }
      const target = clientFilterToParam(data.client_id ?? null) ?? "all";
      if (target === clientParam) {
        return;
      }
      updateParams(
        (params) => {
          params.set("client", target);
          params.set("project", projectId);
        },
        { replace: true },
      );
    })();
  }, [
    tenantId,
    projectId,
    clientParam,
    rows,
    projects.isSuccess,
    projects.isFetching,
    projects.dataUpdatedAt,
    updateParams,
  ]);

  const resolvingProject =
    !!projectId &&
    !selected &&
    (projects.isLoading || projects.isFetching || following === projectId);
  const showClientCard =
    !blank && !selected && !!viewClientId && !resolvingProject;

  return {
    board,
    groups,
    projects,
    selected,
    showClientCard,
    resolvingProject,
  };
}
