/* eslint-disable @typescript-eslint/no-explicit-any -- edge function errors are untyped */
import type { FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useTenantPath } from "@/hooks/useTenantPath";
import type { FacebookTableForm } from "./useFacebookTableForm";
import type { FacebookTableVariant } from "./variants";

/** A URL slug from the table name plus a time suffix. */
function tableSlug(tableName: string): string {
  return `${tableName
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9֐-׿-]/g, "")}-${Date.now().toString(36)}`;
}

/**
 * Creates the report table, runs its first sync and opens it; also guards
 * the submit with the form's required fields.
 */
export function useCreateFacebookTable(
  variant: FacebookTableVariant,
  form: FacebookTableForm,
  handleClose: () => void,
  assignedClientIds?: Array<string>,
) {
  const navigate = useNavigate();
  const { buildPath } = useTenantPath();
  const queryClient = useQueryClient();
  const { validatedAccount, tableName } = form;

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!validatedAccount) {
        throw new Error("יש לאמת את חשבון המודעות");
      }
      const response = await supabase.functions.invoke("crm-tables", {
        method: "POST",
        body: {
          name: tableName,
          slug: tableSlug(tableName),
          category: variant.category(form.category),
          integration_type: variant.integrationType,
          integration_settings: {
            ad_account_id: validatedAccount.id,
            ad_account_name: validatedAccount.name,
            currency: validatedAccount.currency || "ILS",
            date_range: form.dateRange,
            sync_frequency: "daily",
            integration_id: form.selectedIntegrationId,
          },
          agency_id: form.agencyId || null,
          client_id: form.clientId || null,
        },
      });
      if (response.error) {
        throw response.error;
      }
      return response.data;
    },
    onSuccess: async (data) => {
      queryClient.invalidateQueries({
        queryKey: ["crm-tables", form.tenantId],
      });
      toast.success(variant.createdToast);
      try {
        if (variant.syncNotice) {
          toast.info(variant.syncNotice);
        }
        await supabase.functions.invoke(variant.syncFunction, {
          method: "POST",
          body: { table_id: data.id },
        });
        toast.success("הנתונים סונכרנו בהצלחה");
      } catch (error) {
        console.error("Initial sync failed", error);
        toast.error("הטבלה נוצרה אך הסנכרון הראשוני נכשל");
      }
      handleClose();
      navigate(buildPath(`/table/${data.slug}`));
    },
    onError: (error: any) =>
      toast.error(`שגיאה ביצירת הטבלה: ${error.message}`),
  });

  /** Checks the required fields, then creates the table. */
  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!tableName.trim()) {
      return toast.error("יש להזין שם לטבלה");
    }
    if (!validatedAccount) {
      return toast.error("יש לאמת את חשבון המודעות");
    }
    if (assignedClientIds && !form.clientId) {
      return toast.error("יש לבחור לקוח");
    }
    createMutation.mutate();
  }

  return { createMutation, handleSubmit };
}
