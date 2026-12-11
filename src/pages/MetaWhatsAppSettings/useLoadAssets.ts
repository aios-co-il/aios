import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { MetaAuthError, invokeMetaAuth } from "./metaAuth";
import type { ManualForm } from "./useManualForm";
import type { MetaAsset } from "./types";

/** Reads the WABAs and numbers the token can reach ("sync accounts and numbers"). */
export function useLoadAssets(
  tenantId: string | null | undefined,
  form: ManualForm,
) {
  const {
    manualToken,
    manualWabaId,
    manualBusinessId,
    setMetaAppId,
    setDiscoveryLimited,
    setDiscovery,
    setAssets,
    setSelectedPhones,
  } = form;
  return useMutation({
    mutationFn: async () => {
      const data = await invokeMetaAuth({
        action: "list_assets",
        tenant_id: tenantId,
        access_token: manualToken.trim(),
        waba_id: manualWabaId.trim(),
        business_id: manualBusinessId.trim(),
      });
      if (!data?.success) {
        throw new MetaAuthError(
          data?.error || "לא ניתן לקרוא את הנכסים מ-Meta",
          data?.code,
        );
      }
      setMetaAppId(String(data.app_id ?? ""));
      setDiscoveryLimited(Boolean(data.discovery_limited));
      return (data.accounts ?? []) as Array<MetaAsset>;
    },
    onSuccess: (accounts) => {
      setDiscovery(null);
      setAssets(accounts);
      setSelectedPhones([]);
      const total = accounts.reduce(
        (sum, account) => sum + account.phone_numbers.length,
        0,
      );
      if (!total) {
        toast.warning("לא נמצאו מספרי WhatsApp תחת האסימון הזה");
      } else {
        toast.success(`נמצאו ${total} מספרים`);
      }
    },
    onError: (error: Error) => {
      setAssets(null);
      setDiscoveryLimited(false);
      setDiscovery(
        error instanceof MetaAuthError ? (error.details ?? null) : null,
      );
      toast.error(error.message, { duration: 15000 });
    },
  });
}
