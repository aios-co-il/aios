export interface Attachment {
  name: string;
  url: string;
  type: "image" | "file";
  size?: number;
  path?: string;
}

/** The body's attachments: at most six, each with a name and an http(s) URL. */
export function parseAttachments(raw: unknown): Array<Attachment> {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw
    .map((item): Attachment | null => {
      if (!item || typeof item !== "object") {
        return null;
      }
      const fields = item as Record<string, unknown>;
      const name = String(fields.name || "").trim();
      const url = String(fields.url || "").trim();
      const type = fields.type === "image" ? "image" : "file";
      if (!name || !url.startsWith("http")) {
        return null;
      }
      return {
        name,
        url,
        type,
        size: typeof fields.size === "number" ? fields.size : undefined,
        path: typeof fields.path === "string" ? fields.path : undefined,
      };
    })
    .filter((item): item is Attachment => item !== null)
    .slice(0, 6);
}
