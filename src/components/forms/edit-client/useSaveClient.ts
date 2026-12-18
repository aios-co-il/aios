/* eslint-disable @typescript-eslint/no-explicit-any -- client rows come untyped from several lists */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { normalizeOptionalClientDate } from "@/lib/clientTimelineDate";
import type { ClientFormValues } from "./schema";

interface SaveClientInput {
  client: any;
  tenantId: string | null;
  folderLinks: Array<any>;
  attachments: Array<any>;
  dirtyFields: Partial<Record<keyof ClientFormValues, unknown>>;
  canEditFinance: () => boolean;
  onOpenChange: (open: boolean) => void;
}

/** The client row the form saves, without the financial fields. */
function clientUpdate(input: SaveClientInput, values: ClientFormValues) {
  const { folderLinks, attachments, dirtyFields } = input;
  return {
    name: values.name,
    contact_name: values.contact_name || null,
    agency_id: values.agency_id,
    phone: values.phone || null,
    email: values.email || null,
    folder_link: folderLinks[0]?.url || values.folder_link || null,
    folder_links: folderLinks as unknown as any,
    attachments: attachments as unknown as any,
    website: values.website || null,
    notes: values.notes || null,
    status: values.status,
    mood_status: values.mood_status || "happy",
    is_seo_client: values.is_seo_client,
    tier: values.tier || null,
    services: values.services || [],
    meta_ads_account_id: values.meta_ads_account_id || null,
    google_ads_account_id: values.google_ads_account_id || null,
    // Each link is written only when its field was edited, so an
    // untouched field never overwrites the stored value (or another
    // editor's change), whatever the lookup state.
    ...(dirtyFields.google_ads_url
      ? { google_ads_url: values.google_ads_url?.trim() || null }
      : {}),
    ...(dirtyFields.meta_ads_url
      ? { meta_ads_url: values.meta_ads_url?.trim() || null }
      : {}),
    ...(dirtyFields.start_date
      ? { start_date: normalizeOptionalClientDate(values.start_date) }
      : {}),
    ...(dirtyFields.end_date
      ? { end_date: normalizeOptionalClientDate(values.end_date) }
      : {}),
  };
}

/** Saves the client and, for finance editors, its retainer and budget. */
async function saveClient(input: SaveClientInput, values: ClientFormValues) {
  const { client, tenantId } = input;
  if (!tenantId) {
    throw new Error("Tenant ID not found");
  }

  // Require a returned row — RLS denials often come back as success + 0 rows.
  const { data: updatedRows, error: clientError } = await supabase
    .from("clients")
    .update(clientUpdate(input, values))
    .eq("id", client.id)
    .select("id");

  if (clientError) {
    throw clientError;
  }
  if (!updatedRows?.length) {
    throw new Error("אין הרשאה לעדכן את הלקוח (או שהלקוח לא נמצא)");
  }

  // Retainer and budget follow the finance write rule (RLS on
  // client_tenant_financial_data); anyone else saves the client without them.
  if (input.canEditFinance()) {
    const financialPayload = {
      client_id: client.id,
      tenant_id: tenantId,
      retainer: values.retainer ? parseFloat(values.retainer) : null,
      monthly_budget: values.monthly_budget
        ? parseFloat(values.monthly_budget)
        : null,
    };

    const { error: financialError } = await supabase
      .from("client_tenant_financial_data")
      .upsert(financialPayload, {
        onConflict: "client_id,tenant_id",
      });

    if (financialError) {
      throw financialError;
    }
  }
}

/** The save action of the details form. */
export function useSaveClient(input: SaveClientInput) {
  const queryClient = useQueryClient();
  const { client, tenantId } = input;
  return useMutation({
    mutationFn: (values: ClientFormValues) => saveClient(input, values),
    onSuccess: () => {
      toast.success("הלקוח עודכן בהצלחה");
      for (const queryKey of [
        ["clients", tenantId],
        ["client-ad-links", client.id],
        ["client-tenant-financial-data", tenantId],
        ["client-financial-data", tenantId],
        ["accounting-clients", tenantId],
        ["finance-summary", tenantId],
      ]) {
        queryClient.invalidateQueries({ queryKey });
      }
      input.onOpenChange(false);
    },
    onError: (error: any) => {
      toast.error("שגיאה בעדכון הלקוח: " + error.message);
    },
  });
}
