import { ArticleStatusFilter } from "./types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Loader2, Rocket } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { PublishingStudioState } from "./usePublishingStudio";

/** The status and client filters, with publish-all for one client. */
export function ArticleFilters({ studio }: { studio: PublishingStudioState }) {
  const {
    articleClientFilter,
    articleClientOptions,
    articleStatusFilter,
    clientPublishableArticles,
    filteredArticles,
    publishFilteredClient,
    publishingSelected,
    setArticleClientFilter,
    setArticleStatusFilter,
  } = studio;

  return (
    <Card className="flex flex-wrap items-center gap-3 p-3">
      <div className="text-xs font-semibold">סינון מאמרים</div>
      <Select
        value={articleStatusFilter}
        onValueChange={(value) =>
          setArticleStatusFilter(value as ArticleStatusFilter)
        }
      >
        <SelectTrigger className="h-8 w-40 text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">הכול</SelectItem>
          <SelectItem value="published">פורסמו</SelectItem>
          <SelectItem value="unpublished">לא פורסמו</SelectItem>
        </SelectContent>
      </Select>
      <Select
        value={articleClientFilter}
        onValueChange={setArticleClientFilter}
      >
        <SelectTrigger className="h-8 w-64 text-xs">
          <SelectValue placeholder="כל הלקוחות" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">כל הלקוחות</SelectItem>
          {articleClientOptions.map((name) => (
            <SelectItem key={name} value={name}>
              {name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Badge variant="secondary">{filteredArticles.length} תוצאות</Badge>
      <div className="flex-1" />
      <Button
        size="sm"
        onClick={publishFilteredClient}
        disabled={
          articleClientFilter === "all" ||
          !clientPublishableArticles.length ||
          publishingSelected
        }
      >
        {publishingSelected ? (
          <Loader2 className="ml-2 h-4 w-4 animate-spin" />
        ) : (
          <Rocket className="ml-2 h-4 w-4" />
        )}
        פרסם ללקוח ({clientPublishableArticles.length})
      </Button>
    </Card>
  );
}
