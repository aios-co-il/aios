import { useState, type MutableRefObject } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { deployVercelSite } from "./deployVercelSite";
import { publishingDb as db } from "./publishingQueries";
import type { PbnRow } from "./publishingSelectors";

/** What the network actions need from the studio. */
type PbnNetworkInput = {
  tenantId: string;
  setBusy: (busy: boolean) => void;
  refetchVercel: () => Promise<unknown>;
  pbnRows: Array<PbnRow>;
  correlationSynced: MutableRefObject<boolean>;
  closeSiteDialog: () => void;
};

/** Creates or redeploys the whole PBN network on Vercel, one site at a time, with progress. */
export function usePbnNetwork({
  tenantId,
  setBusy,
  refetchVercel,
  pbnRows,
  correlationSynced,
  closeSiteDialog,
}: PbnNetworkInput) {
  const queryClient = useQueryClient();
  const [networkProgress, setNetworkProgress] = useState<{
    current: number;
    total: number;
    name: string;
  } | null>(null);

  /** Creates a Vercel project for each PBN site that has no ready deployment. */
  async function createMissingPbnSites() {
    const missing = pbnRows.filter(
      (row) => row.project?.deployment?.state !== "READY",
    );
    if (!missing.length) {
      return toast.success("כל אתרי ה-PBN כבר קיימים ב-Vercel");
    }
    setBusy(true);
    const failed: Array<string> = [];
    try {
      for (let index = 0; index < missing.length; index += 1) {
        const { site } = missing[index];
        const projectName = `aios-magazine-${site.site_key}`;
        setNetworkProgress({
          current: index + 1,
          total: missing.length,
          name: site.name,
        });
        try {
          const data = await deployVercelSite(
            tenantId,
            projectName,
            "יצירת האתר נכשלה",
          );
          const { error: updateError } = await db
            .from("publishing_sites")
            .update({
              connection_id: data.project.id,
              base_url: null,
              status: "draft",
            })
            .eq("id", site.id);
          if (updateError) {
            throw updateError;
          }
        } catch {
          failed.push(site.name);
        }
      }
      correlationSynced.current = false;
      await Promise.all([
        refetchVercel(),
        queryClient.invalidateQueries({
          queryKey: ["publishing-sites", tenantId],
        }),
      ]);
      if (failed.length) {
        toast.error(`${failed.length} אתרים לא נוצרו: ${failed.join(", ")}`);
      } else {
        toast.success(`${missing.length} אתרים נוצרו ב-Vercel ונקשרו ל-AIOS`);
        closeSiteDialog();
      }
    } finally {
      setBusy(false);
      setNetworkProgress(null);
    }
  }

  /** Redeploys every PBN site so it picks up the current magazine design. */
  async function refreshPbnDesign() {
    if (!pbnRows.length) {
      return;
    }
    setBusy(true);
    const failed: Array<string> = [];
    try {
      for (let index = 0; index < pbnRows.length; index += 1) {
        const { site, project } = pbnRows[index];
        const projectName = project?.name || `aios-magazine-${site.site_key}`;
        setNetworkProgress({
          current: index + 1,
          total: pbnRows.length,
          name: site.name,
        });
        try {
          await deployVercelSite(tenantId, projectName, "שדרוג האתר נכשל");
        } catch (error: unknown) {
          failed.push(
            `${site.name}${error instanceof Error && error.message ? ` (${error.message})` : ""}`,
          );
        }
      }
      await refetchVercel();
      if (failed.length) {
        toast.error(`${failed.length} אתרים לא שודרגו: ${failed.join(", ")}`, {
          duration: 12000,
        });
      } else {
        toast.success(
          "העיצוב החדש נפרס בכל אתרי ה-PBN — רענן את האתרים בלחיצה קשה (Ctrl+Shift+R)",
        );
        closeSiteDialog();
      }
    } finally {
      setBusy(false);
      setNetworkProgress(null);
    }
  }

  return { networkProgress, createMissingPbnSites, refreshPbnDesign };
}
