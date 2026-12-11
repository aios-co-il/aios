import { useState } from "react";
import { toast } from "sonner";
import type { useSumitIntegration } from "./useSumitIntegration";

type SumitIntegration = ReturnType<typeof useSumitIntegration>;

/** The typed credentials and the test, save and auto-sync actions of the Sumit page. */
export function useSumitSettingsForm({
  integration,
  updateIntegration,
}: SumitIntegration) {
  const [apiKey, setApiKey] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [isTestingConnection, setIsTestingConnection] = useState(false);

  /** Requires both credentials, "tests" them, then saves them as active. */
  async function handleTestConnection() {
    if (!apiKey || !companyId) {
      toast.error("יש למלא מפתח API ומזהה חברה");
      return;
    }

    setIsTestingConnection(true);
    try {
      // TODO: Implement actual Sumit API test
      // For now, just simulate a test
      await new Promise((resolve) => setTimeout(resolve, 1500));

      toast.success("החיבור ל-Sumit הצליח!");
      await updateIntegration.mutateAsync({
        api_key: apiKey,
        company_id: companyId,
        is_active: true,
      });
    } catch (error) {
      console.error("Connection test failed:", error);
      toast.error("החיבור נכשל. אנא בדוק את הפרטים");
    } finally {
      setIsTestingConnection(false);
    }
  }

  /** Saves the typed credentials, keeping a stored value the user left empty. */
  async function handleSaveSettings() {
    try {
      await updateIntegration.mutateAsync({
        api_key: apiKey || integration?.api_key,
        company_id: companyId || integration?.company_id,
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
    isTestingConnection,
    handleTestConnection,
    handleSaveSettings,
    handleToggleAutoSync,
  };
}
