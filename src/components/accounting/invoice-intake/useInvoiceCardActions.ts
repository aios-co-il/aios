import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { errorMessage } from "./errorMessage";
import { saveInvoiceAsExpense } from "./saveInvoiceAsExpense";
import type { ClientOption, InvoiceForm, InvoiceUpload } from "./types";

/** Open, save-as-expense and delete actions of one invoice card. */
export function useInvoiceCardActions({
  invoice,
  form,
  clients,
  tenantId,
  onChanged,
}: {
  invoice: InvoiceUpload;
  form: InvoiceForm;
  clients: Array<ClientOption>;
  tenantId: string;
  onChanged: () => void;
}) {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  /** Opens the private file in a new tab, signing its URL once per card. */
  async function openFile() {
    if (signedUrl) {
      window.open(signedUrl, "_blank");
      return;
    }
    const { data } = await supabase.storage
      .from("invoices")
      .createSignedUrl(invoice.file_path, 3600);
    if (data?.signedUrl) {
      setSignedUrl(data.signedUrl);
      window.open(data.signedUrl, "_blank");
    }
  }

  /** Checks the required fields, then records the expense and links the invoice to it. */
  async function saveAsExpense() {
    if (!form.total_amount || !form.invoice_date) {
      toast.error("חובה למלא תאריך וסכום");
      return;
    }
    if (!form.agency_id && !form.client_id) {
      toast.error("יש לבחור סוכנות או לקוח");
      return;
    }
    setSaving(true);
    try {
      const saved = await saveInvoiceAsExpense({
        invoice,
        form,
        clients,
        tenantId,
      });
      if (saved) {
        toast.success("נשמר כהוצאה");
        onChanged();
      }
    } catch (e: unknown) {
      console.error(e);
      toast.error(errorMessage(e) || "שגיאה בשמירה");
    } finally {
      setSaving(false);
    }
  }

  /** Deletes the stored file and its row after the user confirms. */
  async function remove() {
    if (!confirm("למחוק חשבונית זו?")) {
      return;
    }
    await supabase.storage.from("invoices").remove([invoice.file_path]);
    await supabase.from("invoice_uploads").delete().eq("id", invoice.id);
    toast.success("נמחק");
    onChanged();
  }

  return { saving, openFile, saveAsExpense, remove };
}
