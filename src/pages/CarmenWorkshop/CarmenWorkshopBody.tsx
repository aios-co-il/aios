import type { UseQueryResult } from "@tanstack/react-query";
import { LandingSettingsPanel } from "@/components/workshop/landing/LandingSettingsPanel";
import type { ProjectActions } from "@/components/workshop/useWorkshopProjectActions";
import { useStoryboardBoard } from "@/components/workshop/useStoryboardBoard";
import type { WorkshopArtifact } from "@/components/workshop/workshopFeedModel";
import type { WorkshopListRow } from "@/components/workshop/workshopProjectList";
import { WorkshopClientCard } from "@/components/workshop/WorkshopClientCard";
import { WorkshopFeed } from "@/components/workshop/WorkshopFeed/WorkshopFeed";
import { WorkshopProjects } from "@/components/workshop/WorkshopProjects";

type WorkshopGroups = ReturnType<
  typeof import("@/components/workshop/workshopProjectList").groupProjects
>;

type StoryboardBoard = ReturnType<typeof useStoryboardBoard>;

export function CarmenWorkshopBody({
  artifactId,
  artifacts,
  blank,
  board,
  groups,
  byClient,
  onNewProject,
  onOpenChat,
  onSelectArtifact,
  onSelectProject,
  projectActions,
  projects,
  projectsOpen,
  resolvingProject,
  sceneBoard,
  selected,
  showClientCard,
  tenantId,
  viewClientId,
}: {
  artifactId: string | null;
  artifacts: UseQueryResult<Array<WorkshopArtifact>>;
  blank: boolean;
  board: WorkshopListRow | null;
  groups: WorkshopGroups;
  byClient: boolean;
  onNewProject: (department?: string) => void;
  onOpenChat: () => void;
  onSelectArtifact: (id: string | null) => void;
  onSelectProject: (id: string) => void;
  projectActions: ProjectActions;
  projects: UseQueryResult<Array<WorkshopListRow>>;
  projectsOpen: boolean;
  resolvingProject: boolean;
  sceneBoard: StoryboardBoard;
  selected: WorkshopListRow | null;
  showClientCard: boolean;
  tenantId: string | undefined;
  viewClientId: string | null;
}) {
  const boardId = board?.id ?? null;

  return (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      {projectsOpen ? (
        <WorkshopProjects
          groups={groups}
          byClient={byClient}
          selectedId={selected?.id ?? null}
          loading={projects.isLoading}
          error={projects.isError}
          actions={projectActions}
          onSelect={onSelectProject}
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
              onNewProject={onNewProject}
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
                onSelectArtifact(id);
                if (id) {
                  sceneBoard.clearScene();
                }
              }}
              tenantId={tenantId}
              projectId={boardId}
              clientId={board?.client_id ?? null}
              clientName={board?.client_name ?? null}
              storyboard={sceneBoard.storyboard}
              openChat={onOpenChat}
            />
          )}
        </div>
      </main>
    </div>
  );
}
