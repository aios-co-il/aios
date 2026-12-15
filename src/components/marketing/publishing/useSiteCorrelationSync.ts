import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { publishingDb } from "./publishingQueries";
import type { CorrelatedSite } from "./publishingSelectors";
import type { PublishingSite } from "./types";

/**
 * Once per load, copies each matched Vercel project's id, live address and readiness onto its AIOS site.
 * Returns the flag that lets a caller ask for another pass after it changed the projects.
 */
export function useSiteCorrelationSync(
  correlatedSites: Array<CorrelatedSite>,
  tenantId: string,
) {
  const queryClient = useQueryClient();
  const correlationSynced = useRef(false);

  useEffect(() => {
    if (correlationSynced.current || !correlatedSites.length) {
      return;
    }
    const updates = correlatedSites.filter(
      (row): row is CorrelatedSite & { site: PublishingSite } => {
        const { site, project } = row;
        const liveUrl = liveUrlOf(row);
        return (
          !!site &&
          (site.connection_id !== project.id ||
            (!!liveUrl && site.base_url !== liveUrl) ||
            (project.deployment?.state === "READY" && site.status !== "active"))
        );
      },
    );
    if (!updates.length) {
      correlationSynced.current = true;
      return;
    }
    correlationSynced.current = true;
    Promise.all(
      updates.map((row) => {
        const liveUrl = liveUrlOf(row);
        return publishingDb
          .from("publishing_sites")
          .update({
            connection_id: row.project.id,
            ...(liveUrl
              ? { base_url: liveUrl, status: "active" }
              : { status: "draft" }),
          })
          .eq("id", row.site.id);
      }),
    ).then(() =>
      queryClient.invalidateQueries({
        queryKey: ["publishing-sites", tenantId],
      }),
    );
  }, [correlatedSites, queryClient, tenantId]);

  return correlationSynced;
}

/** The project's main domain, else its ready deployment address, as https. */
function liveUrlOf({ project, primaryDomain }: CorrelatedSite) {
  if (primaryDomain) {
    return `https://${primaryDomain}`;
  }
  return project.deployment?.state === "READY" && project.deployment.url
    ? `https://${project.deployment.url}`
    : null;
}
