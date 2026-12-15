import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { errorMessage } from "./errorMessage";
import { publishingDb as db } from "./publishingQueries";
import type { PublishingArticle } from "./types";

/** The article editor dialog and the per-article client assignment. */
export function useArticleEditor(tenantId: string) {
  const queryClient = useQueryClient();
  const [editingArticle, setEditingArticle] =
    useState<PublishingArticle | null>(null);
  const [editorTitle, setEditorTitle] = useState("");
  const [editorExcerpt, setEditorExcerpt] = useState("");
  const [editorContent, setEditorContent] = useState("");
  const [savingArticle, setSavingArticle] = useState(false);

  /** Assigns the article to a client, or to none. */
  async function updateArticleClient(
    article: PublishingArticle,
    nextClientId: string,
  ) {
    const { error } = await db
      .from("publishing_articles")
      .update({
        client_id: nextClientId === "none" ? null : nextClientId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", article.id);
    if (error) {
      return toast.error(error.message || "שיוך הלקוח נכשל");
    }
    await queryClient.invalidateQueries({
      queryKey: ["publishing-articles", tenantId],
    });
    toast.success("שיוך הלקוח עודכן");
  }

  /** Opens the editor on the article, with its paragraphs separated by blank lines. */
  function openArticleEditor(article: PublishingArticle) {
    setEditingArticle(article);
    setEditorTitle(article.title || article.proposed_topic || "");
    setEditorExcerpt(article.excerpt || "");
    setEditorContent(
      Array.isArray(article.content) ? article.content.join("\n\n") : "",
    );
  }

  /** Saves the edited title, excerpt and paragraphs; an article with copy becomes a draft. */
  async function saveArticle() {
    if (!editingArticle || !editorTitle.trim()) {
      return;
    }
    setSavingArticle(true);
    try {
      const paragraphs = editorContent
        .split(/\n\s*\n/)
        .map((paragraph) => paragraph.trim())
        .filter(Boolean);
      const { error } = await db
        .from("publishing_articles")
        .update({
          title: editorTitle.trim(),
          excerpt: editorExcerpt.trim() || null,
          content: paragraphs,
          status: paragraphs.length ? "draft" : editingArticle.status,
          updated_at: new Date().toISOString(),
        })
        .eq("id", editingArticle.id);
      if (error) {
        throw error;
      }
      await queryClient.invalidateQueries({
        queryKey: ["publishing-articles", tenantId],
      });
      setEditingArticle(null);
      toast.success("המאמר נשמר");
    } catch (error: unknown) {
      toast.error(errorMessage(error, "שמירת המאמר נכשלה"));
    } finally {
      setSavingArticle(false);
    }
  }

  return {
    editingArticle,
    setEditingArticle,
    editorTitle,
    setEditorTitle,
    editorExcerpt,
    setEditorExcerpt,
    editorContent,
    setEditorContent,
    savingArticle,
    updateArticleClient,
    openArticleEditor,
    saveArticle,
  };
}
