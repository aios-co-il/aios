import { supabase } from "@/integrations/supabase/client";

export const MAX_LOGO_BYTES = 2 * 1024 * 1024;

/** Uploads an email logo to the tenant's logo bucket and returns its public URL. */
export async function uploadSignatureLogo(
  tenantId: string,
  file: File,
): Promise<string> {
  const ext = file.name.split(".").pop() || "png";
  const path = `${tenantId}/signature-email/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from("tenant-logos")
    .upload(path, file, { upsert: false });
  if (error) {
    throw error;
  }
  const { data } = supabase.storage.from("tenant-logos").getPublicUrl(path);
  return data.publicUrl;
}
