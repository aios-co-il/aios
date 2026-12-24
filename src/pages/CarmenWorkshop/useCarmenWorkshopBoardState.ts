import { useEffect, useState } from "react";
import { filmAspect } from "@/components/workshop/filmFrame";
import { useStoryboardBoard } from "@/components/workshop/useStoryboardBoard";
import { useWorkshopArtifacts } from "@/components/workshop/useWorkshopArtifacts";
import { useWorkshopProjectActions } from "@/components/workshop/useWorkshopProjectActions";
import type { WorkshopListRow } from "@/components/workshop/workshopProjectList";
import {
  startCarmenWorkshopProject,
  useCarmenWorkshopContextSync,
} from "./useCarmenWorkshopBridge";

export function useCarmenWorkshopBoardState({
  board,
  contextClientId,
  projectId,
  setBlank,
  setOpen,
  setProjectsOpen,
  tenantId,
  updateParams,
  viewClientId,
  viewClientName,
  openProject,
}: {
  board: WorkshopListRow | null;
  contextClientId: string | null;
  projectId: string | null;
  setBlank: (value: boolean) => void;
  setOpen: (value: boolean) => void;
  setProjectsOpen: (value: boolean | ((open: boolean) => boolean)) => void;
  tenantId: string | undefined;
  updateParams: (change: (params: URLSearchParams) => void) => void;
  viewClientId: string | null;
  viewClientName: string | null;
  openProject: (id: string) => void;
}) {
  const [artifactId, setArtifactId] = useState<string | null>(null);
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

  useEffect(() => {
    setArtifactId(null);
  }, [boardId]);

  useCarmenWorkshopContextSync({
    boardId,
    boardTitle: board?.title,
    artifactId,
    sceneId: sceneBoard.selectedScene?.id ?? null,
    sceneNumber: sceneBoard.selectedScene?.number ?? null,
    contextClientId,
    viewClientName,
  });

  function startNew(department?: string) {
    startCarmenWorkshopProject({
      department,
      setBlank,
      updateParams,
      setProjectsOpen,
      setOpen,
      viewClientName,
    });
  }

  const projectActions = useWorkshopProjectActions({
    tenantId,
    clientId: viewClientId,
    onCreated: openProject,
    onArchived: (itemId) => {
      if (itemId === projectId) {
        updateParams((params) => params.delete("project"));
      }
    },
    askCarmen: () => startNew(),
  });

  return {
    artifactId,
    artifacts,
    projectActions,
    sceneBoard,
    setArtifactId,
    startNew,
  };
}
