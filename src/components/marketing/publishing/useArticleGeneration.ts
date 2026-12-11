import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { runArticleRequest, withReason } from "./articleRequest";

/** Carmen writes up to ten articles one at a time, with progress and a stop after the current one. */
export function useArticleGeneration(tenantId: string) {
  const queryClient = useQueryClient();
  const [generatingArticleIds, setGeneratingArticleIds] = useState<
    Array<string>
  >([]);
  const [generationProgress, setGenerationProgress] = useState<{
    current: number;
    total: number;
    stopping: boolean;
  } | null>(null);
  const stopGenerationRef = useRef(false);

  /** Asks the run to stop once the article being written is done. */
  function stopArticleGeneration() {
    stopGenerationRef.current = true;
    setGenerationProgress((current) =>
      current ? { ...current, stopping: true } : current,
    );
    toast.info("ההרצה תיעצר מיד לאחר סיום המאמר הנוכחי");
  }

  /** Writes the first ten of the articles, one request each, refreshing the list after every one. */
  async function generateArticles(articleIds: Array<string>) {
    const ids = articleIds.slice(0, 10);
    if (!ids.length || generatingArticleIds.length) {
      return;
    }
    stopGenerationRef.current = false;
    setGeneratingArticleIds(ids);
    setGenerationProgress({ current: 0, total: ids.length, stopping: false });
    let generated = 0;
    let failed = 0;
    let reason: string | null = null;
    let completed = 0;

    try {
      for (const id of ids) {
        if (stopGenerationRef.current) {
          break;
        }
        setGeneratingArticleIds(ids.slice(completed));
        try {
          const outcome = await runArticleRequest({ article_ids: [id] });
          generated += outcome.generated;
          failed += outcome.failed;
          reason = reason ?? outcome.reason;
        } finally {
          completed += 1;
          setGenerationProgress({
            current: completed,
            total: ids.length,
            stopping: stopGenerationRef.current,
          });
          await queryClient.invalidateQueries({
            queryKey: ["publishing-articles", tenantId],
          });
        }
      }

      if (stopGenerationRef.current) {
        toast.warning(
          withReason(
            `ההרצה נעצרה: ${generated} נכתבו, ${failed} נכשלו, ${ids.length - completed} לא התחילו`,
            reason,
          ),
        );
      } else if (failed) {
        const notify = generated ? toast.warning : toast.error;
        notify(
          withReason(`${generated} מאמרים נכתבו, ${failed} נכשלו`, reason),
        );
      } else {
        toast.success(
          generated === 1
            ? "כרמן כתבה את המאמר והוא ממתין לבדיקה"
            : `כרמן כתבה ${generated} מאמרים והם ממתינים לבדיקה`,
        );
      }
    } finally {
      stopGenerationRef.current = false;
      setGeneratingArticleIds([]);
      setGenerationProgress(null);
    }
  }

  return {
    generatingArticleIds,
    generationProgress,
    stopArticleGeneration,
    generateArticles,
  };
}
