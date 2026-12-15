import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { errorMessage } from "./errorMessage";
import {
  allLive,
  isReadyToPublish,
  markPublished,
  revertToReview,
} from "./publishArticles";
import type { PublishingArticle, PublishingSite } from "./types";

/** What publishing needs from the studio. */
type ArticlePublishingInput = {
  tenantId: string;
  articles: Array<PublishingArticle>;
  siteById: Map<string, PublishingSite>;
  articleClientFilter: string;
  clientPublishableArticles: Array<PublishingArticle>;
};

/** The article selection and publishing: mark published, check each page links out, roll back if not. */
export function useArticlePublishing({
  tenantId,
  articles,
  siteById,
  articleClientFilter,
  clientPublishableArticles,
}: ArticlePublishingInput) {
  const queryClient = useQueryClient();
  const [selectedArticleIds, setSelectedArticleIds] = useState<Array<string>>(
    [],
  );
  const [publishingSelected, setPublishingSelected] = useState(false);

  /** Adds the article to the selection or removes it. */
  function toggleArticle(articleId: string, checked: boolean) {
    setSelectedArticleIds((current) =>
      checked
        ? [...new Set([...current, articleId])]
        : current.filter((id) => id !== articleId),
    );
  }

  /** Publishes the unpublished articles among the ids, refusing the whole set if one is not ready. */
  async function publishArticles(
    articleIds: Array<string>,
    clearSelection = false,
  ) {
    const selected = articles.filter(
      (article) =>
        articleIds.includes(article.id) && article.status !== "published",
    );
    const ready = selected.filter(isReadyToPublish);
    if (!selected.length) {
      return toast.error("לא נמצאו מאמרים מוכנים לפרסום");
    }
    if (ready.length !== selected.length) {
      return toast.error(
        `${selected.length - ready.length} מאמרים חסרים תוכן, אתר או קישור יעד`,
      );
    }
    setPublishingSelected(true);
    try {
      await markPublished(ready, siteById, tenantId);
      if (!(await allLive(ready, siteById))) {
        await revertToReview(ready, tenantId);
        throw new Error(
          "הפרסום לא אומת: לפחות עמוד אחד או קישור פנימי אחד אינו נגיש",
        );
      }
      await queryClient.invalidateQueries({
        queryKey: ["publishing-articles", tenantId],
      });
      await queryClient.invalidateQueries({ queryKey: ["seo-monthly-work"] });
      if (clearSelection) {
        setSelectedArticleIds([]);
      }
      toast.success(
        `${selected.length} מאמרים פורסמו; הקישורים זמינים בלשונית "פורסמו"`,
      );
    } catch (error: unknown) {
      toast.error(errorMessage(error, "אישור המאמרים נכשל"));
    } finally {
      setPublishingSelected(false);
    }
  }

  /** Publishes the selected articles and clears the selection on success. */
  function approveAndPublishSelected() {
    return publishArticles(selectedArticleIds, true);
  }

  /** Publishes every ready article of the filtered client and says how many it skips. */
  function publishFilteredClient() {
    if (articleClientFilter === "all") {
      return;
    }
    const skipped = articles.filter(
      (article) =>
        article.customer_name?.trim() === articleClientFilter &&
        article.status !== "published" &&
        !clientPublishableArticles.some(
          (candidate) => candidate.id === article.id,
        ),
    ).length;
    if (skipped) {
      toast.info(
        `${skipped} משימות של ${articleClientFilter} עדיין חסרות תוכן או יעד ולא יפורסמו`,
      );
    }
    return publishArticles(
      clientPublishableArticles.map((article) => article.id),
    );
  }

  return {
    selectedArticleIds,
    setSelectedArticleIds,
    publishingSelected,
    toggleArticle,
    approveAndPublishSelected,
    publishFilteredClient,
  };
}
