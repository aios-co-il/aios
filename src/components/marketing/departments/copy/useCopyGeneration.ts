import {
  CONCEPTS_GENERATE_TIMEOUT_MS,
  COPY_GENERATE_TIMEOUT_MS,
} from "./copyErrors";
import {
  conceptCopyRequestBody,
  saveConceptCopy,
} from "./conceptCopyGeneration";
import {
  conceptsRequestBody,
  saveGeneratedConcepts,
} from "./conceptGeneration";
import type { CopyItem } from "./types";
import type { SelectedCopy } from "./useSelectedCopy";
import { toast } from "sonner";
import { useGenerationControl } from "./useGenerationControl";

/** Concept generation and per-concept copy generation; only one runs at a time. */
export function useCopyGeneration(params: {
  selected: CopyItem | null;
  tenantId: string;
  view: SelectedCopy;
  refresh: () => Promise<void>;
}) {
  const conceptsControl = useGenerationControl(
    false,
    CONCEPTS_GENERATE_TIMEOUT_MS,
  );
  const copyControl = useGenerationControl<string | null>(
    null,
    COPY_GENERATE_TIMEOUT_MS,
  );

  /** Asks Carmen for new concepts once the project has a name or brief. */
  async function generateConcepts() {
    const { selected, tenantId, view } = params;
    if (!selected || conceptsControl.busy || copyControl.busy) {
      return;
    }
    if (!view.conceptGate.canGenerate) {
      toast.error("הוסיפו שם פרויקט או בריף לפני יצירת קונספטים");
      return;
    }
    const run = conceptsControl.start(true);
    try {
      const output = await conceptsControl.invoke(
        run,
        conceptsRequestBody(selected, tenantId, view),
        "כרמן לא הצליחה להציע קונספטים",
      );
      const added = await saveGeneratedConcepts(
        selected,
        tenantId,
        view,
        output,
      );
      toast.success(
        view.concepts.length
          ? `נוספו ${added} קונספטים — לחצו צור קופי על קונספט`
          : "קונספטים מוכנים — לחצו צור קופי על קונספט",
      );
      await params.refresh();
    } catch (error: unknown) {
      conceptsControl.report(error, {
        cancelled: "יצירת הקונספטים בוטלה",
        timedOut: "יצירת הקונספטים ארכה יותר מדי. נסו שוב",
        failed: "יצירת הקונספטים נכשלה",
      });
    } finally {
      conceptsControl.finish(run);
    }
  }

  /** Asks Carmen for copy variations that serve one concept. */
  async function generateCopyForConcept(conceptId: string) {
    const { selected, tenantId, view } = params;
    if (!selected || copyControl.busy || conceptsControl.busy) {
      return;
    }
    const concept = view.concepts.find((item) => item.id === conceptId);
    if (!concept) {
      toast.error("הקונספט לא נמצא");
      return;
    }
    const run = copyControl.start(conceptId);
    try {
      const output = await copyControl.invoke(
        run,
        conceptCopyRequestBody(selected, tenantId, view, concept),
        "כרמן לא הצליחה לכתוב קופי",
      );
      const count = await saveConceptCopy(
        selected,
        tenantId,
        view,
        concept,
        output,
      );
      toast.success(
        count === 1
          ? `נכתבה וריאציה ל«${concept.name}»`
          : `נכתבו ${count} וריאציות ל«${concept.name}»`,
      );
      await params.refresh();
    } catch (error: unknown) {
      copyControl.report(error, {
        cancelled: "כתיבת הקופי בוטלה",
        timedOut: "כתיבת הקופי ארכה יותר מדי. נסו שוב",
        failed: "כתיבת הקופי נכשלה",
      });
    } finally {
      copyControl.finish(run);
    }
  }

  return {
    generatingConcepts: conceptsControl.busy,
    generatingCopyFor: copyControl.busy,
    stopConceptGeneration: conceptsControl.stop,
    stopCopyGeneration: copyControl.stop,
    generateConcepts,
    generateCopyForConcept,
  };
}

export type CopyGeneration = ReturnType<typeof useCopyGeneration>;
