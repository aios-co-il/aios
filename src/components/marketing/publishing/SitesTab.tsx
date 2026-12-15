import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Loader2, Plus } from "lucide-react";
import { PbnSiteRow } from "./PbnSiteRow";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TabsContent } from "@/components/ui/tabs";
import { UnrelatedProjectRow } from "./UnrelatedProjectRow";
import type { PublishingStudioState } from "./usePublishingStudio";

/** The sites tab: every PBN magazine and unassigned Vercel project. */
export function SitesTab({ studio }: { studio: PublishingStudioState }) {
  const {
    loadingSites,
    loadingVercel,
    pbnRows,
    setSiteDialogOpen,
    unrelatedProjects,
  } = studio;

  return (
    <TabsContent value="sites" className="min-h-0 flex-1 mt-0">
      <ScrollArea className="h-full">
        <div className="p-5">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h3 className="font-bold">אתרי PBN</h3>
              <p className="text-xs text-muted-foreground">
                כל אתר במערכת מול פרויקט ה־Vercel, הבילד והדומיין שלו.
              </p>
            </div>
            <Button onClick={() => setSiteDialogOpen(true)}>
              <Plus className="ml-2 h-4 w-4" />
              יצירת אתרים
            </Button>
          </div>
          {loadingVercel || loadingSites ? (
            <Loader2 className="mx-auto mt-12 h-6 w-6 animate-spin" />
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-xs text-muted-foreground">
                    <tr>
                      <th className="p-3 text-right">אתר PBN</th>
                      <th className="p-3 text-right">פרויקט Vercel</th>
                      <th className="p-3 text-right">בילד אחרון</th>
                      <th className="p-3 text-right">דומיין</th>
                      <th className="p-3 text-right">פעולות</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pbnRows.map(({ site, project, primaryDomain }) => (
                      <PbnSiteRow
                        key={site.id}
                        site={site}
                        project={project}
                        primaryDomain={primaryDomain}
                        studio={studio}
                      />
                    ))}
                    {unrelatedProjects.map(({ project }) => (
                      <UnrelatedProjectRow
                        key={project.id}
                        project={project}
                        studio={studio}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      </ScrollArea>
    </TabsContent>
  );
}
