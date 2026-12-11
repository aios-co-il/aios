import type { ChatTurn, CopyPayload } from "../../copyPayload";
import type { RecordingRow } from "./types";

/** Returns the value when it is a string, otherwise an empty string. */
export function asText(value: string | null | undefined): string {
  return typeof value === "string" ? value : "";
}

export const CONTENT_TYPES = [
  { value: "posts", label: "פוסטים" },
  { value: "ads", label: "מודעות" },
  { value: "script", label: "תסריט" },
  { value: "book", label: "ספר" },
];

/** Hebrew label for a copy content type, including legacy type values. */
export function typeLabel(value: string): string {
  return (
    CONTENT_TYPES.find((type) => type.value === value)?.label ??
    (value === "social_post"
      ? "פוסטים"
      : value === "ad_copy" || value === "ad_script"
        ? "מודעות"
        : value === "video_script"
          ? "תסריט"
          : "קופי")
  );
}

/** Maps legacy content types to the four types the settings offer. */
export function normalizeContentType(rawType: string): string {
  if (rawType === "social_post") {
    return "posts";
  }
  if (rawType === "ad_copy" || rawType === "ad_script") {
    return "ads";
  }
  if (rawType === "video_script") {
    return "script";
  }
  return rawType || "posts";
}

/** Short Hebrew "time ago" text (minutes, hours or days) for an ISO time. */
export function timeAgo(iso: string): string {
  const minutes = Math.max(
    1,
    Math.floor((Date.now() - new Date(iso).getTime()) / 60000),
  );
  if (minutes < 60) {
    return `${minutes}ד׳`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours}ש׳`;
  }
  return `${Math.floor(hours / 24)}י׳`;
}

/** Reads the copy chat turns stored in a work item's payload. */
export function readChat(payload: CopyPayload | null): Array<ChatTurn> {
  return (payload?.copy_chat ?? []).map((turn) => ({
    ...turn,
    role: turn.role,
    content: asText(turn.content),
    at: asText(turn.at) || new Date().toISOString(),
  }));
}

/** Makes a storage-safe file name, keeping the extension in lower case. */
export function sanitizeFileName(name: string): string {
  const ext =
    name.lastIndexOf(".") > 0 ? name.slice(name.lastIndexOf(".")) : "";
  const base =
    name.lastIndexOf(".") > 0 ? name.slice(0, name.lastIndexOf(".")) : name;
  return `${base
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 50)}${ext.toLowerCase()}`;
}

/** Whether a meeting recording has any text to use as copy context. */
export function recordingHasText(recording: RecordingRow): boolean {
  return Boolean(
    recording.summary_md || recording.transcription || recording.notes,
  );
}

/** Extracts the copy document after the ---COPY--- marker, without code fences. */
export function extractCopyDocument(output: string): string {
  const marker = output.split(/---COPY---/i);
  const body = (
    marker.length > 1 ? marker.slice(1).join("---COPY---") : output
  ).trim();
  return body
    .replace(/^```(?:markdown|md)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
}
