import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { ClientOption, InvoiceForm, InvoiceUpload } from "./types";

type SaveInput = {
  invoice: InvoiceUpload;
  form: InvoiceForm;
  clients: Array<ClientOption>;
  tenantId: string;
};

/**
 * Records the invoice as a `finance` expense and marks it linked.
 * Returns false after telling the user why when no agency or client can be found.
 */
export async function saveInvoiceAsExpense(input: SaveInput) {
  const agencyId = resolveAgencyId(input);
  if (!agencyId) {
    toast.error("חסרה סוכנות לשיוך ההוצאה");
    return false;
  }
  const clientId = await resolveClientId(input, agencyId);
  if (!clientId) {
    toast.error("יש לבחור לקוח (אין לקוח ברירת מחדל לסוכנות)");
    return false;
  }
  const financeId = await insertExpense(input, agencyId, clientId);
  await linkInvoice(input, agencyId, financeId);
  return true;
}

/** The chosen agency, or else the agency of the chosen client. */
function resolveAgencyId({ form, clients }: SaveInput) {
  if (form.agency_id || !form.client_id) {
    return form.agency_id;
  }
  const client = clients.find((x) => x.id === form.client_id);
  return client?.agency_id || "";
}

/** The chosen client, or else any client of the agency, because `finance.client_id` is NOT NULL. */
async function resolveClientId(
  { form, tenantId }: SaveInput,
  agencyId: string,
) {
  if (form.client_id) {
    return form.client_id;
  }
  const { data: anyClient } = await supabase
    .from("clients")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("agency_id", agencyId)
    .limit(1)
    .maybeSingle();
  return anyClient?.id || "";
}

/** Inserts the expense row and returns its id. */
async function insertExpense(
  { form, tenantId }: SaveInput,
  agencyId: string,
  clientId: string,
) {
  const { data: fin, error: finErr } = await supabase
    .from("finance")
    .insert({
      tenant_id: tenantId,
      agency_id: agencyId,
      client_id: clientId,
      supplier_id: form.supplier_id || null,
      type: "expense",
      amount: Number(form.total_amount),
      date: form.invoice_date,
      category: "חשבונית",
      notes:
        `${form.vendor_name || ""}${form.description ? " — " + form.description : ""}`.trim(),
    })
    .select("id")
    .single();
  if (finErr) {
    throw finErr;
  }
  return fin.id;
}

/** Saves the edited fields on the invoice and links it to the expense. */
async function linkInvoice(
  { invoice, form }: SaveInput,
  agencyId: string,
  financeId: string,
) {
  const { error: upErr } = await supabase
    .from("invoice_uploads")
    .update({
      vendor_name: form.vendor_name || null,
      invoice_date: form.invoice_date || null,
      total_amount: Number(form.total_amount),
      vat_amount: form.vat_amount ? Number(form.vat_amount) : null,
      description: form.description || null,
      supplier_id: form.supplier_id || null,
      client_id: form.client_id || null,
      agency_id: form.agency_id || agencyId,
      status: "linked",
      finance_id: financeId,
    })
    .eq("id", invoice.id);
  if (upErr) {
    throw upErr;
  }
}
