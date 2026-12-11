import type { Tables } from "@/integrations/supabase/types";

/** A row of `invoice_uploads` as the intake tab reads it. */
export type InvoiceUpload = Tables<"invoice_uploads">;

/** A supplier or agency the user can link an invoice to. */
export type NamedOption = { id: string; name: string };

/** A client the user can link an invoice to; its agency fills a missing one. */
export type ClientOption = NamedOption & { agency_id: string | null };

/** The editable fields of one invoice card, all held as input text. */
export type InvoiceForm = {
  vendor_name: string;
  invoice_date: string;
  total_amount: string;
  vat_amount: string;
  description: string;
  supplier_id: string;
  client_id: string;
  agency_id: string;
};

/** Seeds a card's form from what extraction or an earlier save stored. */
export function invoiceFormFrom(invoice: InvoiceUpload): InvoiceForm {
  return {
    vendor_name: invoice.vendor_name || "",
    invoice_date: invoice.invoice_date || "",
    total_amount: invoice.total_amount?.toString() || "",
    vat_amount: invoice.vat_amount?.toString() || "",
    description: invoice.description || "",
    supplier_id: invoice.supplier_id || "",
    client_id: invoice.client_id || "",
    agency_id: invoice.agency_id || "",
  };
}
