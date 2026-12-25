import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import {
  prefillComposer,
  setWorkshopContext,
  subscribeWorkshopEvents,
} from "@/lib/workshopBridge";
import { toast } from "sonner";

export function useCarmenWorkshopBridgeEvents({
  tenantId,
  openProject,
}: {
  tenantId: string | undefined;
  openProject: (id: string) => void;
}) {
  const queryClient = useQueryClient();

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
}

export function useCarmenWorkshopContextSync({
  boardId,
  boardTitle,
  artifactId,
  sceneId,
  sceneNumber,
  contextClientId,
  viewClientName,
}: {
  boardId: string | null;
  boardTitle: string | null | undefined;
  artifactId: string | null;
  sceneId: string | null;
  sceneNumber: number | null;
  contextClientId: string | null;
  viewClientName: string | null;
}) {
  useEffect(() => {
    setWorkshopContext({
      projectId: boardId,
      title: boardTitle ?? null,
      selectedArtifactId: artifactId,
      selectedSceneId: sceneId,
      selectedSceneNumber: sceneNumber,
      clientId: contextClientId,
      clientName: viewClientName,
    });
  }, [
    boardId,
    boardTitle,
    artifactId,
    sceneId,
    sceneNumber,
    contextClientId,
    viewClientName,
  ]);

  useEffect(() => () => setWorkshopContext(null), []);
}

/** A blank board and Carmen's chat; a department's new project starts its line in the chat. */
export function startCarmenWorkshopProject({
  department,
  setBlank,
  updateParams,
  setProjectsOpen,
  setOpen,
  viewClientName,
}: {
  department?: string;
  setBlank: (value: boolean) => void;
  updateParams: (change: (params: URLSearchParams) => void) => void;
  setProjectsOpen: (value: boolean | ((open: boolean) => boolean)) => void;
  setOpen: (value: boolean) => void;
  viewClientName: string | null;
}) {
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
}
