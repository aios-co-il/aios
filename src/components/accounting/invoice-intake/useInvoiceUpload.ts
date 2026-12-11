import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { errorMessage } from "./errorMessage";

/** Uploads dropped or picked files as pending invoices and starts their AI extraction. */
export function useInvoiceUpload(
  tenantId: string | null | undefined,
  onUploaded: () => void,
) {
  const [uploading, setUploading] = useState(false);

  /** Stores each file in turn; a failed extraction is reported but does not stop the rest. */
  async function handleFiles(files: FileList | null) {
    if (!files || !tenantId) {
      return;
    }
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        await uploadInvoiceFile(tenantId, file);
      }
      toast.success("החשבוניות הועלו ונשלחו לזיהוי");
      onUploaded();
    } catch (e: unknown) {
      console.error(e);
      toast.error(errorMessage(e) || "שגיאה בהעלאה");
    } finally {
      setUploading(false);
    }
  }

  return { uploading, handleFiles };
}

/** Puts one file in the private `invoices` bucket, records it and asks for extraction. */
async function uploadInvoiceFile(tenantId: string, file: File) {
  const ext = file.name.split(".").pop() || "bin";
  const path = `${tenantId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error: upErr } = await supabase.storage
    .from("invoices")
    .upload(path, file, {
      contentType: file.type,
      upsert: false,
    });
  if (upErr) {
    throw upErr;
  }

  const { data: row, error: insErr } = await supabase
    .from("invoice_uploads")
    .insert({
      tenant_id: tenantId,
      file_path: path,
      mime_type: file.type,
      status: "pending",
    })
    .select("id")
    .single();
  if (insErr) {
    throw insErr;
  }

  const { error: fnErr } = await supabase.functions.invoke(
    "extract-invoice-data",
    {
      body: { invoice_id: row.id },
    },
  );
  if (fnErr) {
    console.error("extract error", fnErr);
    toast.error(`שגיאה בזיהוי AI: ${file.name}`);
  }
}
