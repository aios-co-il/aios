import { useEffect } from "react";
import { useCommandCenterAccess } from "@/components/carmen-command/access";
import { useCommandCenterSidecar } from "@/contexts/CommandCenterSidecarContext";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { CarmenWorkshopAccessNotice } from "./CarmenWorkshop/CarmenWorkshopAccessNotice";
import { CarmenWorkshopBody } from "./CarmenWorkshop/CarmenWorkshopBody";
import { CarmenWorkshopHeader } from "./CarmenWorkshop/CarmenWorkshopHeader";
import { useCarmenWorkshopAssign } from "./CarmenWorkshop/useCarmenWorkshopAssign";
import { useCarmenWorkshopBoardState } from "./CarmenWorkshop/useCarmenWorkshopBoardState";
import { useCarmenWorkshopBridgeEvents } from "./CarmenWorkshop/useCarmenWorkshopBridge";
import { useCarmenWorkshopProjectList } from "./CarmenWorkshop/useCarmenWorkshopProjectList";
import { useCarmenWorkshopRouting } from "./CarmenWorkshop/useCarmenWorkshopRouting";
import { useCarmenWorkshopViewClient } from "./CarmenWorkshop/useCarmenWorkshopViewClient";

export default function CarmenWorkshop() {
  const { tenant } = useCurrentTenant();
  const tenantId = tenant?.id;
  const { setOpen } = useCommandCenterSidecar();
  const access = useCommandCenterAccess();
  const routing = useCarmenWorkshopRouting();

  useEffect(() => {
    if (access.allowed) {
      setOpen(true);
    }
  }, [access.allowed, setOpen]);

  useCarmenWorkshopBridgeEvents({
    tenantId,
    openProject: routing.openProject,
  });

  const projectList = useCarmenWorkshopProjectList({
    tenantId,
    clientParam: routing.clientParam,
    byClient: routing.byClient,
    projectId: routing.projectId,
    blank: routing.blank,
    viewClientId: routing.viewClientId,
    updateParams: routing.updateParams,
  });

  const { assign, assignClient } = useCarmenWorkshopAssign({
    tenantId,
    byClient: routing.byClient,
    viewClientId: routing.viewClientId,
    selected: projectList.selected,
    updateParams: routing.updateParams,
  });

  const { contextClientId, viewClientName } = useCarmenWorkshopViewClient({
    tenantId,
    viewClientId: routing.viewClientId,
  });

  const boardState = useCarmenWorkshopBoardState({
    board: projectList.board,
    contextClientId,
    projectId: routing.projectId,
    setBlank: routing.setBlank,
    setOpen,
    setProjectsOpen: routing.setProjectsOpen,
    tenantId,
    updateParams: routing.updateParams,
    viewClientId: routing.viewClientId,
    viewClientName,
    openProject: routing.openProject,
  });

  return (
    <div
      data-workshop
      className="flex min-h-[28rem] flex-1 flex-col overflow-hidden"
      dir="rtl"
    >
      <CarmenWorkshopHeader
        assignBusy={assign.isPending}
        board={projectList.board}
        clientFilter={routing.clientFilter}
        onAssign={assignClient}
        onOpenClientCard={() => {
          routing.setBlank(false);
          routing.updateParams((params) => params.delete("project"));
        }}
        onSelectClient={routing.selectClient}
        onToggleProjects={() => routing.setProjectsOpen((value) => !value)}
        projectsOpen={routing.projectsOpen}
        selected={projectList.selected}
        showClientCard={projectList.showClientCard}
        tenantId={tenantId}
        viewClientId={routing.viewClientId}
        viewClientName={viewClientName}
      />
      <CarmenWorkshopAccessNotice
        allowed={access.allowed}
        loading={access.loading}
      />
      <CarmenWorkshopBody
        artifactId={boardState.artifactId}
        artifacts={boardState.artifacts}
        blank={routing.blank}
        board={projectList.board}
        groups={projectList.groups}
        byClient={routing.byClient}
        onNewProject={boardState.startNew}
        onOpenChat={() => setOpen(true)}
        onSelectArtifact={boardState.setArtifactId}
        onSelectProject={routing.openProject}
        projectActions={boardState.projectActions}
        projects={projectList.projects}
        projectsOpen={routing.projectsOpen}
        resolvingProject={projectList.resolvingProject}
        sceneBoard={boardState.sceneBoard}
        selected={projectList.selected}
        showClientCard={projectList.showClientCard}
        tenantId={tenantId}
        viewClientId={routing.viewClientId}
      />
    </div>
  );
}
