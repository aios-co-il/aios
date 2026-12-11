import { GscConnectCard } from "./gsc-integration/GscConnectCard";
import { GscIntegrationCard } from "./gsc-integration/GscIntegrationCard";
import { useGscIntegration } from "./gsc-integration/useGscIntegration";
import type { GscIntegrationProps } from "./gsc-integration/gscIntegrationProps";

export type {
  GscDateRange,
  GscKeywordData,
  GscMultiPeriodData,
} from "./gsc-integration/gscTypes";

/**
 * Google Search Console card of an SEO report: picks the GSC connection and
 * property for the client, loads query rows and shows them. With hideTable
 * it renders nothing and only feeds rows to the parent (SEO dashboard).
 */
export function GscIntegration(props: GscIntegrationProps) {
  const view = useGscIntegration(props);
  const { choice, connect, hideTable } = view;
  if (choice.isLoadingIntegration) {
    return null;
  }
  // SEO dashboard uses GSC only for silent keyword enrichment — no connect CTA.
  if (!choice.gscIntegration) {
    return hideTable ? null : (
      <GscConnectCard
        onConnect={() => connect.mutate()}
        isPending={connect.isPending}
      />
    );
  }
  if (hideTable) {
    return null;
  }
  return <GscIntegrationCard view={view} />;
}
