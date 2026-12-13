/** The summary's Word file: fetched for WhatsApp, base64-encoded for email. */
import { openableRecordingUrl } from "@/lib/recordingFileUrl";

export const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** The file name the Word summary is sent under. */
export function docxFileName(meetingName: string): string {
  return `סיכום פגישה - ${meetingName}.docx`;
}

/** Downloads the summary's Word file from its stored path. */
export async function fetchSummaryDocx(fileUrl: string): Promise<Blob> {
  return await (await fetch(await openableRecordingUrl(fileUrl))).blob();
}

/** The blob's bytes as base64, without the data-URL prefix. */
export async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
