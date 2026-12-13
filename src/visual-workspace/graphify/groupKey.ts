import type {
  GraphifyCommunity,
  GraphifySearchHit,
} from "../hooks/useGraphify";

/** Mirrors public.graphify_node_group: top one/two path segments of source_file. */
export function groupKeyOf(sourceFile: string | null): string | null {
  if (!sourceFile) {
    return null;
  }
  const parts = sourceFile.split("/");
  if (sourceFile.startsWith("src/") || sourceFile.startsWith("supabase/")) {
    return parts.slice(0, 2).join("/");
  }
  return parts.length > 1 ? parts[0] : "קבצי תצורה";
}

/** The community a search hit belongs to, by its community name or path. */
export function communityOfHit(
  hit: GraphifySearchHit,
  communities: Array<GraphifyCommunity>,
): GraphifyCommunity | null | undefined {
  const groupName = hit.community_name || groupKeyOf(hit.source_file);
  return groupName
    ? communities.find((x) => x.group_key === groupName || x.name === groupName)
    : null;
}
