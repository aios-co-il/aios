import { supabase } from "@/integrations/supabase/client";
import type { LeadRecordingItem } from "@/lib/leadRecordings";

/**
 * Opens a recording in a new tab: its own link, or a one-hour signed link to
 * its stored file. Calls onFail when the file cannot be signed.
 */
export async function openLeadRecording(
  item: LeadRecordingItem,
  onFail: (message: string | undefined) => void,
): Promise<void> {
  if (item.url) {
    window.open(item.url, "_blank", "noopener,noreferrer");
    return;
  }
  if (!item.filePath) {
    return;
  }
  const { data, error } = await supabase.storage
    .from(item.bucket ?? "recordings")
    .createSignedUrl(item.filePath, 3600);
  if (error || !data?.signedUrl) {
    onFail(error?.message);
    return;
  }
  window.open(data.signedUrl, "_blank", "noopener,noreferrer");
}
