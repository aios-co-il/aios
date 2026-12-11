import { Tabs, TabsContent } from "@/components/ui/tabs";
import { ResponsiveTabsList } from "@/components/ui/responsive-tabs-list";
import { GoogleAnalyticsTableDialog } from "./GoogleAnalyticsTableDialog";
import { MaskyooSiblingCard } from "./MaskyooSiblingCard";
import { SeoDashboardView } from "./SeoDashboardView";
import { SeoMonthlyWorkTab } from "./seo/SeoMonthlyWorkTab";
import { GaTab } from "./seo-report-tabs/GaTab";
import { GscTab } from "./seo-report-tabs/GscTab";
import { useSeoReport } from "./seo-report-tabs/useSeoReport";

interface SeoReportTabsProps {
  /**
   * Optional: tenant_id of the SEO/Ahrefs crm_table when known by the caller
   * (e.g. when opening the standalone SEO table view inside DynamicTableView).
   * The component still resolves the FULL accessible-tenant scope from clientId
   * so shared-agency reports load regardless of where they were created.
   */
  tenantId?: string;
  clientId: string;
}

/**
 * A client's SEO report: SEO, Search Console, Analytics, Maskyoo calls and
 * monthly work, read across every tenant that shares the client's agency.
 */
export function SeoReportTabs({ tenantId, clientId }: SeoReportTabsProps) {
  const report = useSeoReport(clientId, tenantId);
  const { links, saveLink, tabs, reportTenantId } = report;
  return (
    <div className="space-y-4 min-w-0 max-w-full" dir="rtl">
      <Tabs
        value={tabs.activeTab}
        onValueChange={tabs.setActiveTab}
        className="w-full"
      >
        <ResponsiveTabsList
          items={tabs.tabItems}
          value={tabs.activeTab}
          onValueChange={tabs.setActiveTab}
          mobileLabel="בחר דוח SEO"
        />
        <TabsContent value="maskyoo">
          <MaskyooSiblingCard
            clientId={clientId}
            fallbackTenantId={reportTenantId}
          />
        </TabsContent>
        <TabsContent value="monthly-work">
          <SeoMonthlyWorkTab clientId={clientId} tenantId={reportTenantId} />
        </TabsContent>
        <TabsContent value="seo">
          <SeoDashboardView
            tenantId={reportTenantId}
            clientId={clientId}
            accessibleTenantIds={report.accessibleTenantIds}
            gaRecords={report.gaRecords || []}
            expectedDomain={report.expectedDomain}
            ahrefsProjectId={links.ahrefsProjectId}
            ahrefsMode={links.ahrefsMode}
            ahrefsProtocol={links.ahrefsProtocol}
            initialGscSiteUrl={links.savedGscSiteUrl}
            selectedGscIntegrationId={links.savedGscIntegrationId}
            onGscSiteSelected={(siteUrl) => {
              if (siteUrl && siteUrl !== links.savedGscSiteUrl) {
                saveLink("linkedGscSiteUrl", siteUrl);
              }
            }}
            initialLangFilter={links.savedGscLangFilter}
            onLangFilterChange={(v) => saveLink("linkedGscLangFilter", v)}
            extraGscRows={tabs.gscTop20Rows}
          />
        </TabsContent>
        {report.hasGsc && (
          <TabsContent
            value="gsc"
            forceMount
            className="data-[state=inactive]:hidden"
          >
            <GscTab
              clientId={clientId}
              reportTenantId={reportTenantId}
              tenantIds={report.accessibleTenantIds}
              integrations={report.gscIntegrations}
              savedIntegrationId={links.savedGscIntegrationId}
              gscTables={report.gscTables}
              selectedTableId={report.selectedGscTableId}
              onSelectTable={(id) => {
                report.setSelectedGscTableId(id);
                saveLink("linkedGscTableId", id);
              }}
              domain={report.gscDomain}
              savedSiteUrl={links.savedGscSiteUrl}
              langFilter={links.savedGscLangFilter}
              resolvedFallback={report.resolvedGsc}
              trackedKeywords={report.tracked.trackedKeywords}
              trackedPositions={report.tracked.trackedPositions}
              onTop20Queries={tabs.handleTop20Queries}
              saveLink={saveLink}
            />
          </TabsContent>
        )}
        {report.hasGa && (
          <TabsContent value="ga">
            <GaTab
              gaTables={report.gaTables}
              selectedId={report.selectedGaTableId}
              onSelect={(id) => {
                report.setSelectedGaTableId(id);
                saveLink("linkedGaTableId", id);
              }}
              onCreate={() => report.setShowGaDialog(true)}
              gaRecords={report.gaRecords}
              syncPending={report.syncGa.isPending}
              onSync={(tableId) => report.syncGa.mutate(tableId)}
            />
          </TabsContent>
        )}
      </Tabs>
      <GoogleAnalyticsTableDialog
        open={report.showGaDialog}
        onOpenChange={report.onGaDialogChange}
      />
    </div>
  );
}
