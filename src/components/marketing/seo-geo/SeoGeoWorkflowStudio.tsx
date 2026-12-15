import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { SeoGeoCalendarEntry } from "@/lib/seoGeoDb";
import { SeoGeoArticlePreviewDialog } from "./SeoGeoArticlePreviewDialog";
import { useSeoGeoEntries } from "./workflow-studio/data/useSeoGeoEntries";
import { useSeoGeoKeywords } from "./workflow-studio/data/useSeoGeoKeywords";
import { useSeoGeoProgram } from "./workflow-studio/data/useSeoGeoProgram";
import { useSeoGeoWordpressSites } from "./workflow-studio/data/useSeoGeoWordpressSites";
import { GanttTab } from "./workflow-studio/GanttTab";
import { KeywordsTab } from "./workflow-studio/KeywordsTab";
import { ProgramSettings } from "./workflow-studio/ProgramSettings";
import { SeoGeoChatAside } from "./workflow-studio/SeoGeoChatAside";
import {
  programNoticeFor,
  type SeoGeoWorkItem,
} from "./workflow-studio/seoGeoWorkItem";
import { StudioActions } from "./workflow-studio/StudioActions";
import { useGanttMonth } from "./workflow-studio/useGanttMonth";
import { useSeoGeoActions } from "./workflow-studio/useSeoGeoActions";
import { useSeoGeoChat } from "./workflow-studio/useSeoGeoChat";

/** A project's SEO/GEO workflow: program settings, content gantt, keywords, strategy and Carmen chat. */
export function SeoGeoWorkflowStudio({
  workItem,
  tenantId,
  clientId,
  onPlanRefresh,
  strategyPanel,
}: {
  workItem: SeoGeoWorkItem;
  tenantId: string;
  clientId: string | null;
  onPlanRefresh: () => void;
  strategyPanel?: React.ReactNode;
}) {
  const [previewEntry, setPreviewEntry] = useState<SeoGeoCalendarEntry | null>(
    null,
  );
  const { data: program, isLoading: loadingProgram } = useSeoGeoProgram(
    workItem,
    tenantId,
    clientId,
  );
  const wpSites = useSeoGeoWordpressSites(workItem, tenantId);
  const { data: keywords = [], isLoading: loadingKeywords } = useSeoGeoKeywords(
    workItem.id,
  );
  const { data: entries = [], isLoading: loadingEntries } = useSeoGeoEntries(
    workItem.id,
  );
  const actions = useSeoGeoActions(workItem.id, onPlanRefresh);
  const gantt = useGanttMonth(entries);
  const chat = useSeoGeoChat(workItem.id, actions.invalidate);
  const hasPlan = !!workItem.payload?.seo_plan;
  const programNotice = programNoticeFor(
    workItem,
    clientId,
    loadingProgram,
    !!program,
  );
  const planApproved =
    String(workItem.payload?.seo_plan_status ?? "") === "approved";

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,280px)]">
      <div className="flex min-h-0 min-w-0 flex-col">
        <div className="flex flex-col gap-2 border-b bg-card/60 px-3 py-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3 sm:px-4">
          {programNotice ? (
            <p className="text-xs text-muted-foreground">{programNotice}</p>
          ) : (
            <ProgramSettings
              program={program}
              wpSites={wpSites}
              loadingProgram={loadingProgram}
              updateProgram={actions.updateProgram}
            />
          )}
          <StudioActions
            entries={entries}
            hasPlan={hasPlan}
            planApproved={planApproved}
            materialize={actions.materialize}
            generateEntry={actions.generateEntry}
            publishDue={actions.publishDue}
          />
        </div>

        <Tabs defaultValue="gantt" className="flex min-h-0 flex-1 flex-col">
          <TabsList className="mx-3 mt-2 flex h-auto w-[calc(100%-1.5rem)] flex-wrap gap-1 sm:mx-4 sm:w-fit">
            <TabsTrigger
              value="gantt"
              className="flex-1 text-xs sm:flex-none sm:text-sm"
            >
              גאנט תוכן
            </TabsTrigger>
            <TabsTrigger
              value="keywords"
              className="flex-1 text-xs sm:flex-none sm:text-sm"
            >
              ביטויים
            </TabsTrigger>
            <TabsTrigger
              value="strategy"
              className="flex-1 text-xs sm:flex-none sm:text-sm"
            >
              אסטרטגיה
            </TabsTrigger>
          </TabsList>
          <KeywordsTab
            keywords={keywords}
            loadingKeywords={loadingKeywords}
            toggleKeyword={actions.toggleKeyword}
          />
          <GanttTab
            {...gantt}
            loadingEntries={loadingEntries}
            actions={{ ...actions, onPreview: setPreviewEntry }}
          />
          <TabsContent
            value="strategy"
            className="mt-0 flex-1 overflow-auto p-2"
          >
            {strategyPanel ?? (
              <p className="p-4 text-sm text-muted-foreground">
                בנה תוכנית עם כרמן מהכפתור למעלה.
              </p>
            )}
          </TabsContent>
        </Tabs>
      </div>
      <SeoGeoChatAside {...chat} />
      <SeoGeoArticlePreviewDialog
        entry={previewEntry}
        open={!!previewEntry}
        onClose={() => setPreviewEntry(null)}
        onSaved={actions.invalidate}
      />
    </div>
  );
}
