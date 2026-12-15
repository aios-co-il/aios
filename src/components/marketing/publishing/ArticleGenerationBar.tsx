import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Image as ImageIcon,
  Loader2,
  Rocket,
  Sparkles,
  Square,
} from "lucide-react";
import type { PublishingStudioState } from "./usePublishingStudio";

/** The bar that writes, redraws images for and publishes the selected articles. */
export function ArticleGenerationBar({
  studio,
}: {
  studio: PublishingStudioState;
}) {
  const {
    approveAndPublishSelected,
    generateArticleImages,
    generateArticles,
    generatingArticleIds,
    generationProgress,
    imageProgress,
    publishingSelected,
    selectedArticleIds,
    stopArticleGeneration,
  } = studio;

  return (
    <Card className="flex flex-wrap items-center gap-3 p-3">
      <div className="flex-1 text-xs text-muted-foreground">
        {generationProgress
          ? `כותב מאמר ${Math.min(generationProgress.current + 1, generationProgress.total)} מתוך ${generationProgress.total}${generationProgress.stopping ? " · עוצר לאחר המאמר הנוכחי" : ""}`
          : imageProgress
            ? `מייצר תמונות למאמר ${Math.min(imageProgress.current + 1, imageProgress.total)} מתוך ${imageProgress.total}`
            : `${selectedArticleIds.length} מאמרים נבחרו · כתיבה מרובה מוגבלת ל־10 בכל הרצה`}
      </div>
      {generatingArticleIds.length ? (
        <Button
          variant="destructive"
          onClick={stopArticleGeneration}
          disabled={Boolean(generationProgress?.stopping)}
        >
          <Square className="ml-2 h-4 w-4" />
          {generationProgress?.stopping ? "עוצר..." : "עצור הרצה"}
        </Button>
      ) : (
        <Button
          variant="outline"
          onClick={() => generateArticles(selectedArticleIds)}
          disabled={!selectedArticleIds.length || Boolean(imageProgress)}
        >
          <Sparkles className="ml-2 h-4 w-4" />
          כתיבת נבחרים
        </Button>
      )}
      <Button
        variant="outline"
        onClick={() => generateArticleImages(selectedArticleIds)}
        disabled={
          !selectedArticleIds.length ||
          Boolean(imageProgress) ||
          Boolean(generatingArticleIds.length)
        }
      >
        {imageProgress ? (
          <Loader2 className="ml-2 h-4 w-4 animate-spin" />
        ) : (
          <ImageIcon className="ml-2 h-4 w-4" />
        )}
        יצירת תמונות
      </Button>
      <Button
        onClick={approveAndPublishSelected}
        disabled={!selectedArticleIds.length || publishingSelected}
      >
        {publishingSelected ? (
          <Loader2 className="ml-2 h-4 w-4 animate-spin" />
        ) : (
          <Rocket className="ml-2 h-4 w-4" />
        )}
        אשר ופרסם נבחרים
      </Button>
    </Card>
  );
}
