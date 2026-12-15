import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { errorMessage } from "./errorMessage";
import { publishingDb as db } from "./publishingQueries";
import { SITE_TEMPLATES } from "./siteTemplates";
import type { PublishingSite, VercelProject } from "./types";

/** Creates the ten default magazines and hides Vercel projects from the PBN list. */
export function useSiteActions(
  tenantId: string,
  setBusy: (busy: boolean) => void,
) {
  const queryClient = useQueryClient();

  /** Upserts the ten default magazines as drafts. */
  async function createDefaultSites() {
    setBusy(true);
    try {
      const rows = SITE_TEMPLATES.map((site) => ({
        ...site,
        tenant_id: tenantId,
        destination_type: "pbn",
        status: "draft",
      }));
      const { error } = await db
        .from("publishing_sites")
        .upsert(rows, { onConflict: "tenant_id,site_key" });
      if (error) {
        throw error;
      }
      await queryClient.invalidateQueries({
        queryKey: ["publishing-sites", tenantId],
      });
      toast.success("עשרת המגזינים נוצרו במערכת");
    } catch (error: unknown) {
      toast.error(errorMessage(error, "יצירת האתרים נכשלה"));
    } finally {
      setBusy(false);
    }
  }

  /** Hides a project's site, or records a hidden placeholder for a project no site serves. */
  async function hideVercelProject(
    project: VercelProject,
    site?: PublishingSite,
  ) {
    setBusy(true);
    try {
      if (site) {
        const { error } = await db
          .from("publishing_sites")
          .update({ is_hidden: true })
          .eq("id", site.id);
        if (error) {
          throw error;
        }
      } else {
        const { error } = await db.from("publishing_sites").upsert(
          {
            tenant_id: tenantId,
            site_key: `hidden-${project.id}`,
            name: project.name,
            destination_type: "custom_api",
            connection_id: project.id,
            categories: [],
            status: "paused",
            is_hidden: true,
          },
          { onConflict: "tenant_id,site_key" },
        );
        if (error) {
          throw error;
        }
      }
      await queryClient.invalidateQueries({
        queryKey: ["publishing-sites", tenantId],
      });
      toast.success(`${project.name} הוסתר מרשימת ה-PBN`);
    } catch (error: unknown) {
      toast.error(errorMessage(error, "הסתרת האתר נכשלה"));
    } finally {
      setBusy(false);
    }
  }

  return { createDefaultSites, hideVercelProject };
}
