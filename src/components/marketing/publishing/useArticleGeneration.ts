import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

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
    let completed = 0;

    try {
      for (const id of ids) {
        if (stopGenerationRef.current) {
          break;
        }
        setGeneratingArticleIds(ids.slice(completed));
        try {
          const { data, error } = await supabase.functions.invoke(
            "generate-publishing-articles",
            { body: { article_ids: [id] } },
          );
          if (error) {
            throw error;
          }
          if (data?.error) {
            throw new Error(data.error);
          }
          generated += Number(data?.generated ?? 0);
          failed += Number(data?.failed ?? 0);
        } catch {
          failed += 1;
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
          `ההרצה נעצרה: ${generated} נכתבו, ${failed} נכשלו, ${ids.length - completed} לא התחילו`,
        );
      } else if (failed) {
        toast.warning(`${generated} מאמרים נכתבו, ${failed} נכשלו`);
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
