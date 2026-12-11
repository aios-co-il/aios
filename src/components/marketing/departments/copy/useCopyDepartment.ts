import { useEffect, useRef, useState } from "react";
import type { MarketingClientFilter } from "@/components/marketing/clientFilter";
import { useCopyChat } from "./useCopyChat";
import { useCopyEdits } from "./useCopyEdits";
import { useCopyGeneration } from "./useCopyGeneration";
import { useCopyHandoff } from "./useCopyHandoff";
import { useCopyQueries } from "./useCopyQueries";
import { useProjectActions } from "./useProjectActions";
import { useSelectedCopy } from "./useSelectedCopy";
import { useVariationEditor } from "./useVariationEditor";

/** All state and actions of the copy department screen. */
export function useCopyDepartment(
  tenantId: string,
  clientFilter: MarketingClientFilter,
) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const threadEndRef = useRef<HTMLDivElement>(null);
  const { items, isLoading, clients, agencies, refresh } = useCopyQueries(
    tenantId,
    clientFilter,
  );
  const selected = items.find((item) => item.id === selectedId) ?? null;
  const view = useSelectedCopy(selected, clients, agencies);
  const context = { selected, tenantId, view, refresh };
  const chat = useCopyChat(context);
  const generation = useCopyGeneration(context);
  const edits = useCopyEdits(context);
  const editor = useVariationEditor(context);
  const handoff = useCopyHandoff(context);
  const projects = useProjectActions({
    items,
    tenantId,
    selectedId,
    setSelectedId,
    refresh,
  });
  const { stopConceptGeneration, stopCopyGeneration } = generation;
  const closeEditor = editor.close;

  useEffect(() => {
    if (!selectedId && items[0]?.id) {
      setSelectedId(items[0].id);
    }
    if (selectedId && !items.some((item) => item.id === selectedId)) {
      setSelectedId(items[0]?.id ?? null);
    }
  }, [items, selectedId]);

  useEffect(() => {
    closeEditor();
    stopConceptGeneration("switch");
    stopCopyGeneration("switch");
  }, [selectedId, closeEditor, stopConceptGeneration, stopCopyGeneration]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [view.chat.length, view.copyText, chat.sending]);

  return {
    items,
    isLoading,
    clients,
    selectedId,
    setSelectedId,
    selected,
    view,
    createOpen,
    setCreateOpen,
    settingsOpen,
    setSettingsOpen,
    threadEndRef,
    refresh,
    chat,
    generation,
    edits,
    editor,
    handoff,
    projects,
  };
}

export type CopyDepartmentState = ReturnType<typeof useCopyDepartment>;
