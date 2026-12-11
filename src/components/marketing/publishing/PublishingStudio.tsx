import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArticleEditorDialog } from "./ArticleEditorDialog";
import { ArticleFilters } from "./ArticleFilters";
import { ArticleGenerationBar } from "./ArticleGenerationBar";
import { ArticlesTable } from "./ArticlesTable";
import { DomainDialog } from "./DomainDialog";
import { ImportsTab } from "./ImportsTab";
import { PublishedTab } from "./PublishedTab";
import { SiteDialog } from "./SiteDialog";
import { SitesTab } from "./SitesTab";
import { StudioHeader } from "./StudioHeader";
import { usePublishingStudio } from "./usePublishingStudio";

/** The PBN publishing studio: magazines, Excel import of article tasks, writing and publishing. */
export function PublishingStudio({ tenantId }: { tenantId: string }) {
  const studio = usePublishingStudio(tenantId);
  const { articles, publishedArticles, visiblePbnSites } = studio;

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-muted/10" dir="rtl">
      <StudioHeader studio={studio} />
      <Tabs defaultValue="imports" className="flex min-h-0 flex-1 flex-col">
        <div className="border-b bg-background px-5 pt-2">
          <TabsList>
            <TabsTrigger value="imports">ייבוא Excel</TabsTrigger>
            <TabsTrigger value="articles">
              מאמרים ({articles.length})
            </TabsTrigger>
            <TabsTrigger value="published">
              פורסמו ({publishedArticles.length})
            </TabsTrigger>
            <TabsTrigger value="sites">
              אתרים ({visiblePbnSites.length})
            </TabsTrigger>
          </TabsList>
        </div>
        <ImportsTab studio={studio} />
        <TabsContent value="articles" className="min-h-0 flex-1 mt-0">
          <ScrollArea className="h-full">
            <div className="space-y-3 p-5">
              <ArticleFilters studio={studio} />
              <ArticleGenerationBar studio={studio} />
              <ArticlesTable studio={studio} />
            </div>
          </ScrollArea>
        </TabsContent>
        <PublishedTab studio={studio} />
        <SitesTab studio={studio} />
      </Tabs>
      <ArticleEditorDialog studio={studio} />
      <SiteDialog studio={studio} />
      <DomainDialog studio={studio} />
    </div>
  );
}
