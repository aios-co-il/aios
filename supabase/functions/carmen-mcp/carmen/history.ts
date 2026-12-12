// Prior turns a caller passes to ask_carmen, kept to valid user and
// assistant messages (last 24, 8,000 characters each).
export type HistoryItem = { role: "user" | "assistant"; content: string };

export function normalizeHistory(raw: unknown): Array<HistoryItem> {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw
    .filter(
      (m) =>
        m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string",
    )
    .map((m) => ({
      role: m.role as "user" | "assistant",
      content: String(m.content).slice(0, 8000),
    }))
    .slice(-24);
}
