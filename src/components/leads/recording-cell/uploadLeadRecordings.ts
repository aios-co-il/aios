import { supabase } from "@/integrations/supabase/client";
import { MANUAL_RECORDING_TOPIC } from "../../../../supabase/functions/_shared/manual-recording-topic.ts";

interface LeadRecordingUpload {
  tenantId: string | null;
  leadId: string;
  agencyId?: string | null;
  files: Array<File>;
}

/**
 * Uploads each file under {tenant}/{lead}/ and records it as a manual
 * recording of the lead; resolves with the new recording ids.
 */
export async function uploadLeadRecordings({
  tenantId,
  leadId,
  agencyId,
  files,
}: LeadRecordingUpload): Promise<Array<string>> {
  if (!tenantId) {
    throw new Error("חסר ארגון");
  }
  const uploadedIds: Array<string> = [];
  for (const [index, file] of files.entries()) {
    const ext = file.name.split(".").pop() || "bin";
    const filePath = `${tenantId}/${leadId}/${Date.now()}-${index}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("recordings")
      .upload(filePath, file);
    if (uploadError) {
      throw uploadError;
    }
    const topic = file.name.replace(/\.[^.]+$/, "") || MANUAL_RECORDING_TOPIC;
    const { data, error } = await supabase
      .from("zoom_recordings")
      .insert({
        tenant_id: tenantId,
        lead_id: leadId,
        agency_id: agencyId || null,
        meeting_topic: topic,
        start_time: new Date().toISOString(),
        source: "manual",
        file_path: filePath,
        meeting_id: `manual_${leadId}_${Date.now()}_${index}`,
        recording_type: file.type.startsWith("audio/")
          ? "audio_only"
          : "manual",
      })
      .select("id")
      .single();
    if (error) {
      throw error;
    }
    uploadedIds.push(data.id);
  }
  return uploadedIds;
}
