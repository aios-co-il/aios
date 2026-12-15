import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { deployVercelSite } from "./deployVercelSite";
import { errorMessage } from "./errorMessage";
import { publishingDb as db } from "./publishingQueries";
import { SITE_TEMPLATES } from "./siteTemplates";

/** What the new-site dialog needs from the studio. */
type SiteDialogInput = {
  tenantId: string;
  setBusy: (busy: boolean) => void;
  refetchVercel: () => Promise<unknown>;
};

/** The new-site dialog's state and its one-named-site action. */
export function useSiteDialog({
  tenantId,
  setBusy,
  refetchVercel,
}: SiteDialogInput) {
  const queryClient = useQueryClient();
  const [siteDialogOpen, setSiteDialogOpen] = useState(false);
  const [newSiteName, setNewSiteName] = useState("");

  /** Creates a Vercel site with the typed name and records it as a PBN destination. */
  async function createVercelSite() {
    if (!newSiteName.trim()) {
      return;
    }
    setBusy(true);
    try {
      const data = await deployVercelSite(
        tenantId,
        newSiteName,
        "יצירת האתר נכשלה",
      );
      await db.from("publishing_sites").upsert(
        {
          tenant_id: tenantId,
          site_key: `vercel-${data.project.id}`,
          name: data.project.name,
          destination_type: "pbn",
          connection_id: data.project.id,
          base_url: data.deployment?.url
            ? `https://${data.deployment.url}`
            : null,
          categories: SITE_TEMPLATES[0].categories,
          status: "active",
        },
        { onConflict: "tenant_id,site_key" },
      );
      setSiteDialogOpen(false);
      setNewSiteName("");
      await Promise.all([
        refetchVercel(),
        queryClient.invalidateQueries({
          queryKey: ["publishing-sites", tenantId],
        }),
      ]);
      toast.success("האתר נוצר ונשלח לפריסה");
    } catch (error: unknown) {
      toast.error(errorMessage(error, "יצירת האתר נכשלה"));
    } finally {
      setBusy(false);
    }
  }

  return {
    siteDialogOpen,
    setSiteDialogOpen,
    newSiteName,
    setNewSiteName,
    createVercelSite,
  };
}
