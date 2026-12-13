import { supabase } from "@/integrations/supabase/client";

export function getSigningUrl(token: string) {
  return `${window.location.origin}/sign/${token}`;
}

/** Opens the signed PDF: a full URL directly, a storage path via a 1-hour signed URL. */
export async function downloadSigned(doc: {
  signed_file_url: string | null;
  title: string;
}) {
  if (!doc.signed_file_url) {
    return;
  }
  if (doc.signed_file_url.startsWith("http")) {
    window.open(doc.signed_file_url, "_blank");
    return;
  }
  const { data } = await supabase.storage
    .from("signature-documents")
    .createSignedUrl(doc.signed_file_url, 3600);
  if (data?.signedUrl) {
    window.open(data.signedUrl, "_blank");
  }
}
