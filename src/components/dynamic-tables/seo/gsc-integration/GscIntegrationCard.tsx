import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { GscCardControls } from "./GscCardControls";
import { GscCardTitle } from "./GscCardTitle";
import { GscNotice } from "./GscNotice";
import { GscQueriesTable } from "./GscQueriesTable";
import { GscReconnectNotice } from "./GscReconnectNotice";
import { GscSummaryStats } from "./GscSummaryStats";
import type { GscIntegrationView } from "./useGscIntegration";

/** The visible Search Console card: header, notices, totals and queries. */
export function GscIntegrationCard({ view }: { view: GscIntegrationView }) {
  const { props, choice, sites, queries, connect, effectiveSiteUrl } = view;
  const { availableSites, usableSites, isLoadingSites } = sites;
  const gscData = queries.single.data;
  return (
    <Card className="border-primary/20">
      <CardHeader className="py-3 px-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <GscCardTitle
            email={choice.settings?.google_email}
            isFallback={choice.isFallbackIntegration}
          />
          <GscCardControls view={view} />
        </div>
      </CardHeader>
      {sites.needsReconnect && (
        <GscReconnectNotice
          ownerEmail={sites.reconnectOwnerEmail}
          hasCachedSites={sites.cachedSites.length > 0}
          onReconnect={() => connect.mutate()}
          isPending={connect.isPending}
        />
      )}
      {!sites.needsReconnect &&
        !isLoadingSites &&
        availableSites.length === 0 && (
          <GscNotice>
            החיבור קיים אבל לא נטענו נכסים מ-Search Console. נסה רענון או חיבור
            מחדש.
          </GscNotice>
        )}
      {!isLoadingSites &&
        availableSites.length > 0 &&
        usableSites.length === 0 && (
          <GscNotice>
            אין הרשאת גישה לאף נכס ב-Search Console. בקש מבעל הנכס לאמת אותך
            כמשתמש מורשה, או חבר חשבון Google אחר.
          </GscNotice>
        )}
      {!effectiveSiteUrl && usableSites.length > 0 && !isLoadingSites && (
        <GscNotice>בחר נכס Search Console כדי למשוך נתונים</GscNotice>
      )}
      {gscData && gscData.length > 0 && (
        <CardContent className="px-4 pb-4 pt-0 space-y-4">
          <GscSummaryStats data={gscData} />
          <GscQueriesTable
            data={gscData}
            initialLangFilter={props.initialLangFilter}
            onLangFilterChange={props.onLangFilterChange}
            trackedKeywords={props.trackedKeywords}
            trackedAhrefsPositions={props.trackedAhrefsPositions}
            relevancePersistKey={props.relevancePersistKey}
          />
        </CardContent>
      )}
      {effectiveSiteUrl &&
        !queries.enableMultiPeriod &&
        !gscData &&
        !queries.single.isLoading && (
          <GscNotice>אין נתונים זמינים עבור הנכס שנבחר</GscNotice>
        )}
    </Card>
  );
}
