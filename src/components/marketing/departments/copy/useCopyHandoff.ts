import {
  type HandoffWorkItem,
  suggestedCreativeTarget,
} from "@/components/marketing/copyHandoff";
import { COPY_HANDOFF_NEW_TARGET } from "@/components/marketing/departments/CopyHandoffDialog";
import type { CopyItem } from "./types";
import type { SelectedCopy } from "./useSelectedCopy";
import { errorMessage } from "./copyErrors";
import { loadCopyHandoffTargets } from "../copyHandoffTargets";
import { runCopyHandoff } from "./runCopyHandoff";
import { toast } from "sonner";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

/** Handing approved concepts to a new or existing creative project. */
export function useCopyHandoff(params: {
  selected: CopyItem | null;
  tenantId: string;
  view: SelectedCopy;
  refresh: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [projects, setProjects] = useState<Array<HandoffWorkItem>>([]);
  const [targetId, setTargetId] = useState(COPY_HANDOFF_NEW_TARGET);
  const [loadingTargets, setLoadingTargets] = useState(false);

  const handoff = useMutation({
    mutationFn: async (target: string | null) => {
      if (!params.selected) {
        throw new Error("שייכו לקוח בהגדרות כדי להעביר לקריאייטיב");
      }
      return runCopyHandoff({
        item: params.selected,
        tenantId: params.tenantId,
        view: params.view,
        targetId: target,
      });
    },
    onSuccess: async (result) => {
      setOpen(false);
      toast.success(
        result.mode === "updated"
          ? `עודכן הפרויקט «${result.title}» בקריאייטיב`
          : `נוצר פרויקט קריאייטיב «${result.title}»`,
      );
      await params.refresh();
    },
    onError: (error: unknown) =>
      toast.error(errorMessage(error, "ההעברה נכשלה")),
  });

  /** Hands off right away when no creative project is open, otherwise asks which one. */
  async function start() {
    const { selected } = params;
    const block = handoffBlock(selected, params.view);
    if (block || !selected?.client_id) {
      toast.error(block ?? "");
      return;
    }
    setLoadingTargets(true);
    try {
      const copyItem: HandoffWorkItem = {
        id: selected.id,
        title: selected.title,
        payload: selected.payload ?? {},
        client_id: selected.client_id,
        status: selected.status,
        current_stage_id: selected.current_stage_id,
      };
      const openProjects = await loadCopyHandoffTargets(
        params.tenantId,
        copyItem,
      );
      if (openProjects.length === 0) {
        handoff.mutate(null);
        return;
      }
      const suggested = suggestedCreativeTarget(copyItem, openProjects);
      setProjects(openProjects);
      setTargetId(suggested?.id ?? COPY_HANDOFF_NEW_TARGET);
      setOpen(true);
    } catch (error: unknown) {
      toast.error(errorMessage(error, "לא הצלחתי לטעון פרויקטי קריאייטיב"));
    } finally {
      setLoadingTargets(false);
    }
  }

  return {
    open,
    setOpen,
    projects,
    targetId,
    setTargetId,
    pending: handoff.isPending,
    loadingTargets,
    start,
    confirm: () =>
      handoff.mutate(targetId === COPY_HANDOFF_NEW_TARGET ? null : targetId),
  };
}

export type CopyHandoff = ReturnType<typeof useCopyHandoff>;

/** The toast that blocks the handoff, or null when it can start. */
function handoffBlock(selected: CopyItem | null, view: SelectedCopy) {
  if (!selected?.client_id) {
    return "שייכו לקוח בהגדרות כדי להעביר לקריאייטיב";
  }
  if (view.approvedConcepts.length === 0) {
    return "אשרו לפחות קונספט אחד לפני ההעברה לקריאייטיב";
  }
  if (view.copyVariations.length > 0 && view.approvedCopies.length === 0) {
    return "אשרו לפחות וריאציית קופי אחת לפני ההעברה לקריאייטיב";
  }
  return null;
}
