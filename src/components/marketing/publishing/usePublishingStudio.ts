import { useState } from "react";
import { usePublishingQueries } from "./publishingQueries";
import { useArticleEditor } from "./useArticleEditor";
import { useArticleGeneration } from "./useArticleGeneration";
import { useArticleImport } from "./useArticleImport";
import { useArticlePublishing } from "./useArticlePublishing";
import { useDomainDialog } from "./useDomainDialog";
import { useImageRegeneration } from "./useImageRegeneration";
import { usePbnNetwork } from "./usePbnNetwork";
import { usePublishingView } from "./usePublishingView";
import { useSiteActions } from "./useSiteActions";
import { useSiteCorrelationSync } from "./useSiteCorrelationSync";
import { useSiteDialog } from "./useSiteDialog";

/** Everything the studio's sections read and do, gathered from its topic hooks. */
export type PublishingStudioState = ReturnType<typeof usePublishingStudio>;

/** The studio's data, derived views and actions for one tenant. */
export function usePublishingStudio(tenantId: string) {
  const [busy, setBusy] = useState(false);
  const queries = usePublishingQueries(tenantId);
  const view = usePublishingView(queries);
  const correlationSynced = useSiteCorrelationSync(
    view.correlatedSites,
    tenantId,
  );
  const siteDialog = useSiteDialog({
    tenantId,
    setBusy,
    refetchVercel: queries.refetchVercel,
  });
  const network = usePbnNetwork({
    tenantId,
    setBusy,
    refetchVercel: queries.refetchVercel,
    pbnRows: view.pbnRows,
    correlationSynced,
    closeSiteDialog: () => siteDialog.setSiteDialogOpen(false),
  });
  const importer = useArticleImport({
    tenantId,
    sites: queries.sites,
    siteByKey: view.siteByKey,
    clientByName: view.clientByName,
    setBusy,
  });
  const publishing = useArticlePublishing({
    tenantId,
    articles: queries.articles,
    siteById: view.siteById,
    articleClientFilter: view.articleClientFilter,
    clientPublishableArticles: view.clientPublishableArticles,
  });
  return {
    busy,
    ...queries,
    ...view,
    ...useSiteActions(tenantId, setBusy),
    ...useDomainDialog(tenantId),
    ...siteDialog,
    ...network,
    ...importer,
    ...useArticleEditor(tenantId),
    ...useArticleGeneration(tenantId),
    ...useImageRegeneration(tenantId),
    ...publishing,
  };
}
