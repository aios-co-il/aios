import type { MutableRefObject } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

/** What the refresh button needs to re-pull live Search Console data. */
export interface GscRefreshInput {
  forceLiveRef: MutableRefObject<boolean>;
  isFallbackIntegration: boolean;
  enableMultiPeriod: boolean;
  integrationId?: string;
  effectiveSiteUrl: string;
  refetchSites: () => Promise<unknown>;
  refetchMulti: () => Promise<{
    error: unknown;
    data?: { current?: Array<unknown> };
  }>;
  refetchData: () => Promise<{ error: unknown; data?: Array<unknown> }>;
}

/** Shows how many keywords the refresh brought. */
function toastRefreshed(count: number) {
  toast.success(`נתוני GSC עודכנו (${count.toLocaleString()} ביטויים)`);
}

/** Click handler that re-pulls sites and keyword rows past the server cache. */
export function useGscRefresh(input: GscRefreshInput) {
  const queryClient = useQueryClient();
  return async function refresh() {
    try {
      input.forceLiveRef.current = true;
      if (!input.isFallbackIntegration) {
        await input.refetchSites();
      }
      if (input.enableMultiPeriod) {
        await queryClient.invalidateQueries({
          queryKey: [
            "gsc-multi-period",
            input.integrationId,
            input.effectiveSiteUrl,
          ],
        });
        const result = await input.refetchMulti();
        if (result.error) {
          throw result.error;
        }
        toastRefreshed(result.data?.current?.length ?? 0);
      } else {
        await queryClient.invalidateQueries({
          queryKey: [
            "gsc-keyword-data",
            input.integrationId,
            input.effectiveSiteUrl,
          ],
        });
        const result = await input.refetchData();
        if (result.error) {
          throw result.error;
        }
        toastRefreshed(Array.isArray(result.data) ? result.data.length : 0);
      }
    } catch (error) {
      console.error("GSC refresh failed:", error);
      toast.error("שגיאה ברענון נתוני Google Search Console");
    }
  };
}
