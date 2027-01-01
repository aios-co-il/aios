import { getErrorMessage } from "@functions/_shared/errors/error-message";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import {
  useAgencyClients,
  useTableDialogAgencies,
} from "@/hooks/useAgencyClients";
import {
  fetchAdAccount,
  normalizeAdAccountId,
  type AdAccount,
} from "./adAccount";
import { useFacebookConnection } from "./useFacebookConnection";

/** The fields and account check of a Facebook ads table dialog. */
export function useFacebookTableForm(
  open: boolean,
  assignedClientIds?: Array<string>,
) {
  const { tenantId } = useCurrentTenant();
  const [tableName, setTableName] = useState("");
  const [adAccountInput, setAdAccountInput] = useState("");
  const [validatedAccount, setValidatedAccount] = useState<AdAccount | null>(
    null,
  );
  const [isValidating, setIsValidating] = useState(false);
  const [validationError, setValidationError] = useState("");
  const [dateRange, setDateRange] = useState("last_30_days");
  const [category, setCategory] = useState("");
  const [agencyId, setAgencyId] = useState("");
  const [clientId, setClientId] = useState("");
  const [clientSearch, setClientSearch] = useState("");
  const connection = useFacebookConnection(tenantId, open);
  const { selectedIntegrationId, setSelectedIntegrationId } = connection;

  const { data: agencies = [] } = useTableDialogAgencies({
    includeShared: true,
    enabled: open,
  });
  const { data: rawClients = [] } = useAgencyClients(agencyId || null, {
    enabled: open,
  });
  const clients = assignedClientIds
    ? rawClients.filter((client) => assignedClientIds.includes(client.id))
    : rawClients;

  useEffect(() => {
    setClientId("");
    setClientSearch("");
  }, [agencyId]);

  useEffect(() => {
    setValidatedAccount(null);
    setValidationError("");
  }, [selectedIntegrationId]);

  /** Checks the typed ad account through the chosen connection. */
  async function validateAccount() {
    const normalizedId = normalizeAdAccountId(adAccountInput);
    if (!normalizedId) {
      setValidationError("יש להזין מזהה חשבון מודעות תקין");
      setValidatedAccount(null);
      return;
    }
    if (!selectedIntegrationId) {
      setValidationError("יש לבחור חיבור Facebook");
      return;
    }
    setIsValidating(true);
    setValidationError("");
    setValidatedAccount(null);
    try {
      const account = await fetchAdAccount(selectedIntegrationId, normalizedId);
      setValidatedAccount(account);
      setAdAccountInput(account.id || `act_${normalizedId}`);
      toast.success("חשבון המודעות אומת בהצלחה");
    } catch (error) {
      const message =
        typeof error === "string" ? "" : getErrorMessage(error, "");
      setValidationError(message || "לא ניתן לאמת את חשבון המודעות");
    } finally {
      setIsValidating(false);
    }
  }

  /** Clears every field back to its start value. */
  function reset() {
    setTableName("");
    setAdAccountInput("");
    setValidatedAccount(null);
    setValidationError("");
    setDateRange("last_30_days");
    setCategory("");
    setAgencyId("");
    setClientId("");
    setClientSearch("");
    setSelectedIntegrationId("");
  }

  return {
    tenantId,
    ...connection,
    agencies,
    clients,
    tableName,
    setTableName,
    adAccountInput,
    setAdAccountInput,
    validatedAccount,
    setValidatedAccount,
    isValidating,
    validationError,
    setValidationError,
    dateRange,
    setDateRange,
    category,
    setCategory,
    agencyId,
    setAgencyId,
    clientId,
    setClientId,
    clientSearch,
    setClientSearch,
    validateAccount,
    reset,
  };
}

/** The state and actions useFacebookTableForm returns. */
export type FacebookTableForm = ReturnType<typeof useFacebookTableForm>;
