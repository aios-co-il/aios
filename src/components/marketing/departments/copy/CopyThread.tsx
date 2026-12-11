import type { CopyChat } from "./useCopyChat";
import { CopyConceptsPanel } from "@/components/marketing/departments/CopyConceptsPanel";
import { CopyDocument } from "./CopyDocument";
import type { CopyEdits } from "./useCopyEdits";
import type { CopyGeneration } from "./useCopyGeneration";
import type { CopyItem } from "./types";
import { CopyVariationsPanel } from "@/components/marketing/departments/CopyVariationsPanel";
import { Loader2 } from "lucide-react";
import type { RefObject } from "react";
import type { SelectedCopy } from "./useSelectedCopy";
import type { VariationEditor } from "./useVariationEditor";

/** The open project's requests, concepts, variations and full copy document. */
export function CopyThread({
  selected,
  tenantId,
  view,
  chat,
  generation,
  edits,
  editor,
  threadEndRef,
  refresh,
}: {
  selected: CopyItem;
  tenantId: string;
  view: SelectedCopy;
  chat: CopyChat;
  generation: CopyGeneration;
  edits: CopyEdits;
  editor: VariationEditor;
  threadEndRef: RefObject<HTMLDivElement>;
  refresh: () => Promise<void>;
}) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
      <div className="mx-auto flex w-[95%] flex-col gap-4 py-6" dir="rtl">
        {view.chat
          .filter((turn) => turn.role === "user")
          .map((turn, index) => (
            <div key={`${turn.at}-${index}`} className="flex justify-start">
              <div
                className="max-w-[85%] rounded-2xl bg-muted px-4 py-2.5 text-right text-sm leading-relaxed [unicode-bidi:plaintext]"
                dir="auto"
              >
                {turn.content}
              </div>
            </div>
          ))}
        {chat.pendingPrompt && (
          <div className="flex justify-start">
            <div
              className="max-w-[85%] rounded-2xl bg-muted px-4 py-2.5 text-right text-sm leading-relaxed [unicode-bidi:plaintext]"
              dir="auto"
            >
              {chat.pendingPrompt}
            </div>
          </div>
        )}
        {chat.sending && (
          <div
            className="flex items-center justify-start gap-2 px-1 text-xs text-muted-foreground"
            dir="rtl"
          >
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>כרמן כותבת…</span>
          </div>
        )}

        <CopyConceptsPanel
          concepts={view.concepts}
          copies={view.copyVariations}
          generating={generation.generatingConcepts}
          canGenerate={view.conceptGate.canGenerate}
          lockGenerate={Boolean(generation.generatingCopyFor)}
          generatingCopyFor={generation.generatingCopyFor}
          blockReason={view.conceptGate.block}
          onGenerate={() => void generation.generateConcepts()}
          onCancel={() => generation.stopConceptGeneration("cancel")}
          onToggleApprove={(id) => void edits.toggleConceptApproval(id)}
          onDelete={(id) => void edits.deleteConcept(id)}
          onAssignCopy={(conceptId, copyId) =>
            void edits.assignConceptCopy(conceptId, copyId)
          }
          onGenerateCopy={(id) => void generation.generateCopyForConcept(id)}
          onCancelCopy={() => generation.stopCopyGeneration("cancel")}
        />
        <CopyVariationsPanel
          variations={view.copyVariations}
          generating={Boolean(generation.generatingCopyFor)}
          generatingConceptName={
            view.concepts.find(
              (item) => item.id === generation.generatingCopyFor,
            )?.name ?? null
          }
          onToggleApprove={(id) => void edits.toggleCopyApproval(id)}
          onEdit={editor.open}
          onDelete={(id) => void edits.deleteCopyVariation(id)}
        />
        {view.copyText ? (
          <CopyDocument
            selected={selected}
            tenantId={tenantId}
            defaultOpen={view.copyVariations.length <= 1}
            onSaved={refresh}
          />
        ) : null}
        <div ref={threadEndRef} />
      </div>
    </div>
  );
}
