import type { ResolvedGscIntegration } from "@/hooks/useResolvedGscIntegration";
import type { ClientIntegration } from "@/lib/tenantIntegrationsClient";
import { SearchConsoleDashboard } from "../SearchConsoleDashboard";
import { GscIntegration, type GscKeywordData } from "../seo/GscIntegration";
import { GscAccountSelect } from "./GscAccountSelect";
import { GscTableSelector } from "./GscTableSelector";
import type { GscLangFilter, LinkedTable } from "./seoTableLinks";

/** Props for {@link GscTab}. */
interface GscTabProps {
  clientId: string;
  reportTenantId: string;
  tenantIds: Array<string>;
  integrations: Array<ClientIntegration & { id: string }> | undefined;
  savedIntegrationId: string;
  gscTables: Array<LinkedTable>;
  selectedTableId: string;
  onSelectTable: (id: string) => void;
  /** Domain for the live Search Console view when no table is linked. */
  domain: string;
  savedSiteUrl: string;
  langFilter: GscLangFilter;
  resolvedFallback: ResolvedGscIntegration;
  trackedKeywords: Array<string>;
  trackedPositions: Record<string, number>;
  onTop20Queries: (rows: Array<GscKeywordData>) => void;
  /** Saves one SEO table link (account, site or language). */
  saveLink: (key: string, value: string) => void;
}

/**
 * The Search Console tab: the account picker, then the linked table's
 * dashboard, or the live Search Console view with its site selector.
 */
export function GscTab(props: GscTabProps) {
  const { gscTables, selectedTableId, saveLink, savedSiteUrl } = props;
  /** Saves the chosen language filter. */
  function saveLang(v: GscLangFilter) {
    saveLink("linkedGscLangFilter", v);
  }
  /** Saves a newly chosen Search Console site. */
  function saveSite(siteUrl: string) {
    if (siteUrl && siteUrl !== savedSiteUrl) {
      saveLink("linkedGscSiteUrl", siteUrl);
    }
  }
  const tableSelector = (
    <GscTableSelector
      tables={gscTables}
      selectedId={selectedTableId}
      onSelect={props.onSelectTable}
    />
  );
  return (
    <>
      {Array.isArray(props.integrations) && props.integrations.length > 0 && (
        <GscAccountSelect
          integrations={props.integrations}
          value={props.savedIntegrationId}
          onChange={(integrationId) => {
            if (integrationId !== props.savedIntegrationId) {
              saveLink("gsc_integration_id", integrationId);
            }
          }}
        />
      )}
      {selectedTableId ? (
        <div className="space-y-3">
          {gscTables.length > 1 && tableSelector}
          <SearchConsoleDashboard
            tableId={selectedTableId}
            initialLangFilter={props.langFilter}
            onLangFilterChange={saveLang}
            seedTrackedKeywords={props.trackedKeywords}
            trackedAhrefsPositions={props.trackedPositions}
            relevancePersistKey={props.clientId}
            onTop20Queries={props.onTop20Queries}
          />
        </div>
      ) : (
        <div className="space-y-3">
          {gscTables.length > 0 && tableSelector}
          <GscIntegration
            tenantId={props.reportTenantId}
            tenantIds={props.tenantIds}
            clientId={props.clientId}
            domain={props.domain}
            initialSiteUrl={savedSiteUrl}
            selectedIntegrationId={props.savedIntegrationId}
            showIntegrationSelector={false}
            initialLangFilter={props.langFilter}
            resolvedFallback={props.resolvedFallback}
            trackedKeywords={props.trackedKeywords}
            trackedAhrefsPositions={props.trackedPositions}
            relevancePersistKey={props.clientId}
            onLangFilterChange={saveLang}
            onSiteSelected={saveSite}
          />
        </div>
      )}
    </>
  );
}
