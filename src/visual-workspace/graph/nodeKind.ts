/** The color of each node kind. */
export const KIND_COLORS: Record<string, string> = {
  component: "#6366f1",
  hook: "#8b5cf6",
  page: "#0ea5e9",
  edge_function: "#f59e0b",
  concept: "#10b981",
  rationale: "#f43f5e",
  lib: "#14b8a6",
  other: "#94a3b8",
};

/** Node kind is inferred from file_type (concept/rationale) or source path (code nodes). */
export function nodeKind(
  fileType: string | null,
  sourceFile: string | null,
): string {
  if (fileType === "concept" || fileType === "rationale") {
    return fileType;
  }
  const f = sourceFile || "";
  if (f.startsWith("supabase/functions")) {
    return "edge_function";
  }
  if (f.startsWith("src/pages")) {
    return "page";
  }
  if (f.startsWith("src/hooks")) {
    return "hook";
  }
  if (f.startsWith("src/components") || f.startsWith("src/visual-workspace")) {
    return "component";
  }
  if (
    f.startsWith("src/lib") ||
    f.startsWith("src/contexts") ||
    f.startsWith("src/integrations")
  ) {
    return "lib";
  }
  return "other";
}

/** The color of a node, by its kind. */
export function colorFor(
  fileType: string | null,
  sourceFile: string | null,
): string {
  return KIND_COLORS[nodeKind(fileType, sourceFile)] || KIND_COLORS.other;
}
