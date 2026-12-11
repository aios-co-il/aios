import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { saveTelephonySettings } from "./saveTelephonySettings";
import { storedPaycallKey, useTelephonyData } from "./useTelephonyData";

/** Telephony page state: loaded rows, the editable form and its save. */
export function useTelephonySettings() {
  const { tenantId } = useCurrentTenant();
  const { userId } = useCurrentUser();
  const queryClient = useQueryClient();
  const { settings, isLoading, paycallIntegration } = useTelephonyData(
    tenantId,
    userId,
  );

  const [personalPhone, setPersonalPhone] = useState("");
  const [virtualNumber, setVirtualNumber] = useState("");
  const [autoRecord, setAutoRecord] = useState(true);
  const [apiKey, setApiKey] = useState("");
  const [isInitialized, setIsInitialized] = useState(false);

  // Fill the form once when the saved row arrives.
  if (settings && !isInitialized) {
    setPersonalPhone(settings.personal_phone || "");
    setVirtualNumber(settings.virtual_number || "");
    setAutoRecord(settings.auto_record ?? true);
    setIsInitialized(true);
  }

  const savedKey = storedPaycallKey(paycallIntegration);
  if (paycallIntegration && !apiKey && savedKey) {
    setApiKey(savedKey);
  }

  const save = useMutation({
    mutationFn: () =>
      saveTelephonySettings(tenantId, userId, {
        personalPhone,
        virtualNumber,
        autoRecord,
        apiKey,
      }),
    onSuccess: () => {
      toast.success("הגדרות טלפוניה נשמרו בהצלחה");
      queryClient.invalidateQueries({
        queryKey: ["telephony-settings", tenantId],
      });
      queryClient.invalidateQueries({
        queryKey: ["paycall-integration", tenantId],
      });
    },
    onError: (err: Error) => {
      toast.error("שגיאה בשמירת הגדרות", { description: err.message });
    },
  });

  return {
    isLoading,
    isConnected: !!paycallIntegration,
    form: { personalPhone, virtualNumber, autoRecord, apiKey },
    setPersonalPhone,
    setVirtualNumber,
    setAutoRecord,
    setApiKey,
    save: () => save.mutate(),
    isSaving: save.isPending,
  };
}
