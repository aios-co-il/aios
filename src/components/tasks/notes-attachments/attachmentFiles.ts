/** Task attachments: the stored shape, the size limit, safe storage names and size labels. */
export interface TaskAttachment {
  name: string;
  path: string;
  type: string;
  size?: number;
  uploaded_at?: string;
}

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

/** A storage-safe file name: ASCII letters, digits, _ and -, at most 50 before the extension. */
export function sanitize(name: string) {
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 ? name.slice(dot).toLowerCase() : "";
  const base = (dot > 0 ? name.slice(0, dot) : name)
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 50);
  return (base || "file") + ext;
}

/** "12 KB" or "1.5 MB"; empty when the size is unknown. */
export function formatSize(size?: number) {
  if (!size) {
    return "";
  }
  if (size < 1024 * 1024) {
    return `${Math.max(1, Math.round(size / 1024))} KB`;
  }
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}
