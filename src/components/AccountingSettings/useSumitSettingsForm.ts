import { useState } from "react";
import { toast } from "sonner";
import type { useSumitIntegration } from "./useSumitIntegration";

type SumitIntegration = ReturnType<typeof useSumitIntegration>;

/** The typed credentials and the activate, save and auto-sync actions of the Sumit page. */
export function useSumitSettingsForm({
  integration,
  updateIntegration,
}: SumitIntegration) {
  const [apiKey, setApiKey] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [isActivating, setIsActivating] = useState(false);

  /**
   * Requires both credentials and saves them as active. Nothing checks them
   * with Sumit here (no read-only Sumit endpoint is confirmed yet), so the
   * user is told the first payment link is the real check.
   */
  async function handleActivate() {
    if (!apiKey || !companyId) {
      toast.error("יש למלא מפתח API ומזהה חברה");
      return;
    }

    setIsActivating(true);
    try {
      await updateIntegration.mutateAsync({
        api_key: apiKey,
        company_id: companyId,
        is_active: true,
      });
      toast.info(
        "הפרטים נשמרו. הם ייבדקו מול Sumit ביצירת קישור התשלום הראשון",
      );
    } catch (error) {
      console.error("Saving Sumit credentials failed:", error);
    } finally {
      setIsActivating(false);
    }
  }

  /** Saves the typed credentials, keeping a stored value the user left empty. */
  async function handleSaveSettings() {
    try {
      await updateIntegration.mutateAsync({
        ...(apiKey ? { api_key: apiKey } : {}),
        company_id: companyId || integration?.company_id || undefined,
      });
    } catch (error) {
      console.error("Error saving settings:", error);
    }
  }

  /** Turns automatic sync on or off. */
  async function handleToggleAutoSync(enabled: boolean) {
    try {
      await updateIntegration.mutateAsync({
        auto_sync_enabled: enabled,
      });
    } catch (error) {
      console.error("Error toggling auto sync:", error);
    }
  }

  return {
    apiKey,
    setApiKey,
    companyId,
    setCompanyId,
    isActivating,
    handleActivate,
    handleSaveSettings,
    handleToggleAutoSync,
  };
}
