export function formatLeadTableFieldValue(
  value: unknown,
  type = "text",
): string {
  if (value == null || value === "") {
    return "—";
  }
  if (type === "checkbox") {
    return value === true || value === "true" ? "כן" : "לא";
  }
  if (typeof value === "number") {
    return String(value);
  }
  if (typeof value === "string") {
    const date = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (type === "date" && date) {
      return `${date[3]}/${date[2]}/${date[1]}`;
    }
    if (value.startsWith("[")) {
      try {
        const parsed = JSON.parse(value) as unknown;
        if (Array.isArray(parsed)) {
          return parsed.map(String).filter(Boolean).join(", ") || "—";
        }
      } catch {
        return value;
      }
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(String).filter(Boolean).join(", ") || "—";
  }
  return "—";
}

export function formatLeadFilesColumn(lead: {
  attachments?: unknown;
  folder_links?: unknown;
  folder_link?: string | null;
}): string {
  const attachments = Array.isArray(lead.attachments)
    ? lead.attachments.length
    : 0;
  const links = Array.isArray(lead.folder_links) ? lead.folder_links.length : 0;
  const folder = lead.folder_link?.trim() ? 1 : 0;
  const total = attachments + links + folder;
  if (!total) {
    return "—";
  }
  return total === 1 ? "קובץ אחד" : `${total} קבצים`;
}

export function readLeadCustomColumnValue(
  formData: unknown,
  fieldKey: string,
): unknown {
  if (!formData || typeof formData !== "object" || Array.isArray(formData)) {
    return null;
  }
  return (formData as Record<string, unknown>)[fieldKey];
}
