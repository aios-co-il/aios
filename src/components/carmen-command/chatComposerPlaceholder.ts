/** What the chat's input says while it is empty, by what the chat is doing. */
export function chatComposerPlaceholder({
  sidecarPlaceholder,
  isTranscribing,
  isTranscribeRecording,
  liveVoice,
  isShared,
  assistantName,
}: {
  /** Set in the side column (null for its default text); undefined elsewhere. */
  sidecarPlaceholder: string | null | undefined;
  isTranscribing: boolean;
  isTranscribeRecording: boolean;
  /** A live voice conversation, open or still opening; null with none. */
  liveVoice: "live" | "opening" | null;
  isShared: boolean;
  assistantName: string;
}): string {
  if (sidecarPlaceholder !== undefined) {
    return sidecarPlaceholder ?? "תיאור תיקון / בקשה למסך הנוכחי…";
  }
  if (isTranscribing) {
    return "ממללת…";
  }
  if (isTranscribeRecording) {
    return "מקליטה לתמלול…";
  }
  if (liveVoice) {
    return liveVoice === "live" ? "שיחה חיה" : "פותחת…";
  }
  return isShared ? "הודעה למרחב המשותף…" : `כתוב ל${assistantName}…`;
}
