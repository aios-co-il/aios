import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PanelRightClose, PanelRightOpen } from "lucide-react";
import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useCommandCenterSidecar } from "@/contexts/CommandCenterSidecarContext";
import { useCommandCenterAccess } from "@/components/carmen-command/access";
import { Button } from "@/components/ui/button";
import { WorkshopFeed } from "@/components/workshop/WorkshopFeed/WorkshopFeed";
import { useWorkshopArtifacts } from "@/components/workshop/useWorkshopArtifacts";
import { useStoryboardBoard } from "@/components/workshop/useStoryboardBoard";
import { filmAspect } from "@/components/workshop/storyboardScenes";
import {
  prefillComposer,
  setWorkshopContext,
  subscribeWorkshopEvents,
} from "@/lib/workshopBridge";
import { WorkshopProjects } from "@/components/workshop/WorkshopProjects";
import { useWorkshopProjectActions } from "@/components/workshop/useWorkshopProjectActions";
import { WorkshopClientCard } from "@/components/workshop/WorkshopClientCard";
import { LandingSettingsPanel } from "@/components/workshop/landing/LandingSettingsPanel";
import { WorkshopAssignControl } from "@/components/workshop/WorkshopAssignControl";
import {
  defaultProject,
  groupProjects,
  type WorkshopListRow,
} from "@/components/workshop/workshopProjectList";
import { ClientSelector } from "@/components/marketing/ClientSelector";
import {
  ALL_CLIENTS_FILTER,
  clientFilterToParam,
  parseClientFilter,
  type MarketingClientFilter,
} from "@/components/marketing/clientFilter";
import { toast } from "sonner";
import { ASSET_BUCKET } from "../../supabase/functions/_shared/workshop/assets.ts";
import { syncClientAssets } from "../../supabase/functions/_shared/workshop/client-assets.ts";
import { assignClientErrorMessage } from "../../supabase/functions/_shared/workshop/departments.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function CarmenWorkshop() {
  const { tenant } = useCurrentTenant();
  const tenantId = tenant?.id;
  const { setOpen } = useCommandCenterSidecar();
  const access = useCommandCenterAccess();
  const [searchParams, setSearchParams] = useSearchParams();
  // ?client= all | general | <uuid> (the marketing convention); ?project=<uuid>.
  const parsedClient = parseClientFilter(searchParams.get("client"));
  // ClientSelector and the list rows compare ids exactly, and Postgres returns them in lower case.
  const clientFilter =
    parsedClient && UUID.test(parsedClient)
      ? parsedClient.toLowerCase()
      : parsedClient;
  const clientParam = clientFilterToParam(clientFilter) ?? "all";
  const viewClientId =
    clientFilter &&
    clientFilter !== ALL_CLIENTS_FILTER &&
    UUID.test(clientFilter)
      ? clientFilter
      : null;
  const byClient = clientFilter === ALL_CLIENTS_FILTER;
  const projectParam = searchParams.get("project");
  const projectId =
    projectParam && UUID.test(projectParam) ? projectParam.toLowerCase() : null;
  const [blank, setBlank] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(() => !!viewClientId);
  const [artifactId, setArtifactId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const updateParams = useCallback(
    (
      change: (params: URLSearchParams) => void,
      options: { replace?: boolean } = {},
    ) =>
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          change(next);
          return next;
        },
        { replace: options.replace },
      ),
    [setSearchParams],
  );

  const openProjectId = useRef(projectId);
  openProjectId.current = projectId;
  const openProject = useCallback(
    (id: string) => {
      setBlank(false);
      // Carmen reports the open project again on later turns; that adds no history entry.
      if (openProjectId.current === id) {
        return;
      }
      updateParams((params) => params.set("project", id));
    },
    [updateParams],
  );

  const selectClient = (filter: MarketingClientFilter) => {
    setBlank(false);
    updateParams(
      (params) => {
        params.set("client", clientFilterToParam(filter) ?? "all");
        params.delete("project");
      },
      { replace: true },
    );
  };

  // A project in the URL (a deep link, or back to it) is never the blank board.
  useEffect(() => {
    if (projectId) {
      setBlank(false);
    }
  }, [projectId]);

  useEffect(() => {
    if (access.allowed) {
      setOpen(true);
    }
  }, [access.allowed, setOpen]);

  useEffect(
    () =>
      subscribeWorkshopEvents((event) => {
        void queryClient.invalidateQueries({
          queryKey: ["carmen-workshop-projects", tenantId],
        });
        if (event.event === "project") {
          openProject(event.item_id);
        }
      }),
    [queryClient, tenantId, openProject],
  );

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

  // One client in view and no project picked: the client card. Otherwise the latest board.
  const selected = blank
    ? null
    : projectId
      ? (rows.find((item) => item.id === projectId) ?? null)
      : viewClientId
        ? null
        : defaultProject(rows);
  // Every project opens here, on the board with Carmen's chat, whatever its department.
  const board = selected;

  // The open project is not in this filter's list: Carmen started it for another client, or with
  // no client, or moved it. Follow it to its own client, the way the header assign control does,
  // so the board and Carmen's context stay on it. Checked once per list fetch.
  const followedFetch = useRef<string | null>(null);
  const [following, setFollowing] = useState<string | null>(null);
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

  const assign = useMutation({
    mutationFn: async ({
      itemId,
      clientId,
    }: {
      itemId: string;
      clientId: string | null;
    }) => {
      // One assign path for every department; the RPC refuses moving an SEO or social project.
      // No client: the function's null default takes the project off its client.
      const { error } = await supabase.rpc("workshop_assign_client", {
        p_item_id: itemId,
        p_client_id: clientId ?? undefined,
      });
      if (error) {
        throw error;
      }
      // Every project opens on the board, so its assets tab gets the client's material.
      const synced = await syncClientAssets(
        supabase,
        { tenantId: tenantId ?? "", itemId, clientId },
        (path) =>
          supabase.storage.from(ASSET_BUCKET).getPublicUrl(path).data.publicUrl,
      );
      return { itemId, clientId, synced };
    },
    onError: (error: { message?: string }) =>
      toast.error(assignClientErrorMessage(error)),
    onSuccess: ({ itemId, clientId, synced }) => {
      if (synced.error) {
        toast.error("הפרויקט שויך, אך הנכסים של הלקוח לא נטענו");
      } else if (clientId) {
        toast.success(
          synced.added > 0
            ? `הפרויקט שויך ללקוח, ו-${synced.added} נכסים שלו נוספו ללשונית הנכסים`
            : "הפרויקט שויך ללקוח",
        );
      } else {
        toast.success("השיוך ללקוח הוסר");
      }
      // The project now belongs elsewhere: follow it rather than lose the open board.
      if (!byClient && clientId !== viewClientId) {
        updateParams(
          (params) => {
            params.set("client", clientFilterToParam(clientId) ?? "all");
            params.set("project", itemId);
          },
          { replace: true },
        );
      }
      void queryClient.invalidateQueries({
        queryKey: ["workshop-assets", tenantId, itemId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["carmen-workshop-projects", tenantId],
      });
    },
  });
  const assignClient = (clientId: string | null) => {
    if (selected && tenantId) {
      assign.mutate({
        itemId: selected.id,
        clientId,
      });
    }
  };

  // Only a client the client picker lists (the tenant's active clients) is named, as the list
  // shows only theirs; any other id in the URL is an unknown client.
  const viewClient = useQuery({
    queryKey: ["carmen-workshop-client", tenantId, viewClientId],
    queryFn:
      tenantId && viewClientId
        ? async () => {
            const { data } = await supabase
              .from("clients")
              .select("name")
              .eq("id", viewClientId)
              .eq("tenant_id", tenantId)
              .eq("status", "active")
              .maybeSingle();
            return (data?.name as string | undefined) ?? null;
          }
        : skipToken,
  });
  const viewClientName = viewClientId ? (viewClient.data ?? null) : null;
  // Carmen starts no project for a client the picker does not list: its projects would not show.
  const contextClientId = viewClient.data === null ? null : viewClientId;

  // The board's list row brings the film's format and edit flag, so both hold from its first render.
  const boardId = board?.id ?? null;
  const artifacts = useWorkshopArtifacts(tenantId, boardId);
  const sceneBoard = useStoryboardBoard({
    tenantId,
    projectId: boardId,
    aspect: filmAspect(board ? { format: board.format } : null),
    edit: board?.workshop_edit === true,
    onPickScene: () => setArtifactId(null),
    openChat: () => setOpen(true),
  });
  const sceneId = sceneBoard.selectedScene?.id ?? null;
  const sceneNumber = sceneBoard.selectedScene?.number ?? null;

  useEffect(() => {
    setArtifactId(null);
  }, [boardId]);

  useEffect(() => {
    setWorkshopContext({
      projectId: boardId,
      title: board?.title ?? null,
      selectedArtifactId: artifactId,
      selectedSceneId: sceneId,
      selectedSceneNumber: sceneNumber,
      clientId: contextClientId,
      clientName: viewClientName,
    });
  }, [
    boardId,
    board?.title,
    artifactId,
    sceneId,
    sceneNumber,
    contextClientId,
    viewClientName,
  ]);

  useEffect(() => () => setWorkshopContext(null), []);

  /** A blank board and Carmen's chat; a department's new project starts its line in the chat. */
  const startNew = (department?: string) => {
    setBlank(true);
    updateParams((params) => params.delete("project"));
    setProjectsOpen(false);
    setOpen(true);
    if (department) {
      prefillComposer(`פרויקט ${department} חדש: `);
    }
    toast.info(
      viewClientName
        ? `פרויקט חדש ל${viewClientName}: כתבי לכרמן מה ליצור`
        : "פרויקט חדש: כתבי לכרמן מה ליצור",
    );
  };

  // A project in the URL that this list lacks is still being looked up: not the client card yet.
  const resolvingProject =
    !!projectId &&
    !selected &&
    (projects.isLoading || projects.isFetching || following === projectId);
  const showClientCard =
    !blank && !selected && !!viewClientId && !resolvingProject;
  const projectActions = useWorkshopProjectActions({
    tenantId,
    clientId: viewClientId,
    onCreated: openProject,
    // The open project left the list: show the client card or the latest board instead.
    onArchived: (itemId) => {
      if (itemId === projectId) {
        updateParams((params) => params.delete("project"));
      }
    },
    askCarmen: () => startNew(),
  });

  return (
    <div
      data-workshop
      className="flex min-h-[28rem] flex-1 flex-col overflow-hidden"
      dir="rtl"
    >
      <header className="flex shrink-0 flex-wrap items-center gap-3 border-b px-3 py-2 md:px-4 md:py-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 shrink-0 gap-1.5"
          aria-expanded={projectsOpen}
          onClick={() => setProjectsOpen((value) => !value)}
        >
          {projectsOpen ? (
            <PanelRightClose className="h-4 w-4" />
          ) : (
            <PanelRightOpen className="h-4 w-4" />
          )}
          פרויקטים
        </Button>
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold md:text-lg">
            הסדנה של כרמן
          </h1>
          <p className="truncate text-xs text-muted-foreground">
            {selected
              ? selected.title?.trim() || "ללא שם"
              : showClientCard
                ? (viewClientName ?? "כרטיס לקוח")
                : "פרויקט חדש"}
          </p>
        </div>
        <div className="ms-auto flex flex-wrap items-center gap-2">
          {viewClientId && !showClientCard ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8"
              onClick={() => {
                setBlank(false);
                updateParams((params) => params.delete("project"));
              }}
            >
              כרטיס לקוח
            </Button>
          ) : null}
          <ClientSelector
            tenantId={tenantId}
            value={clientFilter}
            valueLabel={viewClientId ? (viewClientName ?? "לקוח") : null}
            onChange={selectClient}
            allowGeneral
            allowAllClients
            generalLabel="ללא לקוח"
          />
          {board ? (
            <WorkshopAssignControl
              tenantId={tenantId}
              item={board}
              busy={assign.isPending}
              onAssign={assignClient}
            />
          ) : null}
        </div>
      </header>
      {!access.loading && !access.allowed ? (
        <p className="shrink-0 border-b bg-amber-50 px-4 py-2 text-sm text-amber-900">
          כרמן לא פתוחה לחשבון הזה. אפשר לבקש גישה בהגדרות של כרמן, תחת הרשאות.
        </p>
      ) : null}
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {projectsOpen ? (
          <WorkshopProjects
            groups={groups}
            byClient={byClient}
            selectedId={selected?.id ?? null}
            loading={projects.isLoading}
            error={projects.isError}
            actions={projectActions}
            onSelect={openProject}
          />
        ) : null}
        <main className="flex min-h-0 min-w-0 flex-1 flex-col">
          {board?.project_type === "landing" ? (
            <LandingSettingsPanel
              tenantId={tenantId}
              itemId={board.id}
              clientId={board.client_id}
            />
          ) : null}
          <div className="min-h-0 flex-1">
            {showClientCard && viewClientId ? (
              <WorkshopClientCard
                tenantId={tenantId}
                clientId={viewClientId}
                onNewProject={startNew}
              />
            ) : (
              <WorkshopFeed
                artifacts={artifacts.data ?? []}
                loading={
                  artifacts.isLoading ||
                  (!blank && (projects.isLoading || resolvingProject))
                }
                hasProject={!!board}
                selectedId={artifactId}
                onSelect={(id) => {
                  setArtifactId(id);
                  if (id) {
                    sceneBoard.clearScene();
                  }
                }}
                tenantId={tenantId}
                projectId={boardId}
                clientId={board?.client_id ?? null}
                clientName={board?.client_name ?? null}
                storyboard={sceneBoard.storyboard}
                openChat={() => setOpen(true)}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
