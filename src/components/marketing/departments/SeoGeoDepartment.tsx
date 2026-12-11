import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import {
  ALL_CLIENTS_FILTER,
  type MarketingClientFilter,
} from "@/components/marketing/clientFilter";
import { PublishingStudio } from "@/components/marketing/publishing/PublishingStudio";
import { SeoProjectIntakeDialog } from "@/components/marketing/seo-geo/SeoProjectIntakeDialog";
import { useSeoDepartmentContext } from "./seo-geo-department/data/useSeoDepartmentContext";
import { useSeoItems } from "./seo-geo-department/data/useSeoItems";
import { useSeoSignals } from "./seo-geo-department/data/useSeoSignals";
import { readIntakeResearch } from "./seo-geo-department/seoItem";
import { SeoAIDialog } from "./seo-geo-department/SeoAIDialog";
import { SeoProjectList } from "./seo-geo-department/SeoProjectList";
import { SeoProjectMain } from "./seo-geo-department/SeoProjectMain";
import {
  SeoSectionTabs,
  type SeoWorkspace,
} from "./seo-geo-department/SeoSectionTabs";
import { SeoSignalsAside } from "./seo-geo-department/SeoSignalsAside";

interface Props {
  clientFilter: MarketingClientFilter;
  tenantId: string;
}

/** The marketing SEO/GEO department: plans, strategy, live signals and PBN publishing. */
export function SeoGeoDepartment({ clientFilter, tenantId }: Props) {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [workspace, setWorkspace] = useState<SeoWorkspace>("strategy");
  const { data: context, isLoading: loadingContext } = useSeoDepartmentContext(
    clientFilter,
    tenantId,
  );
  const {
    data: result,
    isLoading,
    error: itemsError,
  } = useSeoItems(clientFilter, tenantId, context?.seoStage?.id);
  const items = useMemo(() => result?.items ?? [], [result]);
  const invalidItems = result?.invalidItems ?? [];
  const signals = useSeoSignals(clientFilter, tenantId);
  useEffect(() => {
    if (!selectedId && items[0]?.id) {
      setSelectedId(items[0].id);
    }
    if (selectedId && !items.some((item) => item.id === selectedId)) {
      setSelectedId(items[0]?.id ?? null);
    }
  }, [items, selectedId]);
  const selected = items.find((item) => item.id === selectedId) ?? null;
  const plan = useMemo(() => selected?.payload?.seo_plan, [selected?.payload]);

  /** Reload the project list after a change. */
  async function refresh() {
    await queryClient.invalidateQueries({
      queryKey: ["seo-department-items", clientFilter, tenantId],
    });
  }

  if (loadingContext && clientFilter && clientFilter !== ALL_CLIENTS_FILTER) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-500" />
      </div>
    );
  }
  const sectionHeader = (
    <div className="border-b bg-background px-3 py-2 sm:px-4">
      <SeoSectionTabs workspace={workspace} onWorkspaceChange={setWorkspace} />
    </div>
  );
  if (workspace === "publishing") {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        {sectionHeader}
        <PublishingStudio tenantId={tenantId} />
      </div>
    );
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {sectionHeader}
      <div className="flex min-h-0 flex-1 flex-col bg-muted/10 xl:grid xl:grid-cols-[minmax(0,240px)_minmax(0,1fr)_minmax(0,240px)]">
        <SeoProjectList
          items={items}
          selectedId={selectedId}
          isLoading={isLoading}
          itemsError={itemsError}
          invalidItems={invalidItems}
          onSelect={setSelectedId}
          onCreate={() => setCreateOpen(true)}
        />
        <SeoProjectMain
          selected={selected}
          plan={plan}
          clientFilter={clientFilter}
          tenantId={tenantId}
          onRefresh={refresh}
          onOpenAi={() => setAiOpen(true)}
        />
        <SeoSignalsAside
          signals={signals}
          intakeResearch={readIntakeResearch(selected)}
        />
        <SeoProjectIntakeDialog
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          tenantId={tenantId}
          defaultClientId={
            clientFilter !== ALL_CLIENTS_FILTER ? clientFilter : null
          }
          onCreated={async (id) => {
            setSelectedId(id);
            setCreateOpen(false);
            await refresh();
          }}
        />
        {selected && (
          <SeoAIDialog
            open={aiOpen}
            onClose={() => setAiOpen(false)}
            item={selected}
            hasPlan={!!plan}
            onCompleted={async () => {
              setAiOpen(false);
              await refresh();
            }}
          />
        )}
      </div>
    </div>
  );
}
