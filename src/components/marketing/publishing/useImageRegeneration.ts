import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { runArticleRequest, withReason } from "./articleRequest";

/** Redraws the hero and inline images of up to ten written articles, with progress. */
export function useImageRegeneration(tenantId: string) {
  const queryClient = useQueryClient();
  const [imageProgress, setImageProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);

  /** Redraws the images of the first ten articles, one request each. */
  async function generateArticleImages(articleIds: Array<string>) {
    const ids = articleIds.slice(0, 10);
    if (!ids.length || imageProgress) {
      return;
    }
    setImageProgress({ current: 0, total: ids.length });
    let generated = 0;
    let failed = 0;
    let reason: string | null = null;
    try {
      for (const [index, id] of ids.entries()) {
        try {
          const outcome = await runArticleRequest({
            article_ids: [id],
            mode: "images",
          });
          generated += outcome.generated;
          failed += outcome.failed;
          reason = reason ?? outcome.reason;
        } finally {
          setImageProgress({ current: index + 1, total: ids.length });
          await queryClient.invalidateQueries({
            queryKey: ["publishing-articles", tenantId],
          });
        }
      }
      if (failed) {
        const notify = generated ? toast.warning : toast.error;
        notify(
          withReason(
            `${generated} מאמרים קיבלו תמונות חדשות, ${failed} נכשלו`,
            reason,
          ),
        );
      } else {
        toast.success(
          generated === 1
            ? "התמונות נוצרו מחדש למאמר"
            : `התמונות נוצרו מחדש ל-${generated} מאמרים`,
        );
      }
    } finally {
      setImageProgress(null);
    }
  }

  return { imageProgress, generateArticleImages };
}
