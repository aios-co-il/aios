import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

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
    try {
      for (const [index, id] of ids.entries()) {
        try {
          const { data, error } = await supabase.functions.invoke(
            "generate-publishing-articles",
            { body: { article_ids: [id], mode: "images" } },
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
          setImageProgress({ current: index + 1, total: ids.length });
          await queryClient.invalidateQueries({
            queryKey: ["publishing-articles", tenantId],
          });
        }
      }
      if (failed) {
        toast.warning(
          `${generated} מאמרים קיבלו תמונות חדשות, ${failed} נכשלו`,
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
