export type LeadValueFilterMode = "show" | "hide";

/** Sentinel stage id used when a hide filter excludes every known stage. */
export const NO_MATCHING_STAGE_ID = "__no_matching_stage__";

/** Empty selection means every pipeline stage. "all" is the legacy single-select value. */
export function normalizeLeadStageIds(value: unknown): Array<string> {
  const raw = Array.isArray(value) ? value : value == null ? [] : [value];
  const seen = new Set<string>();
  const ids: Array<string> = [];
  for (const item of raw) {
    if (typeof item !== "string") {
      continue;
    }
    const id = item.trim();
    if (!id || id === "all" || seen.has(id)) {
      continue;
    }
    seen.add(id);
    ids.push(id);
  }
  return ids;
}

/** Unknown values stay on "show" so older presets keep include-only behavior. */
export function normalizeLeadValueFilterMode(
  value: unknown,
): LeadValueFilterMode {
  return value === "hide" ? "hide" : "show";
}

export function leadMatchesStageFilter(
  status: string | null | undefined,
  stageIds: ReadonlyArray<string>,
  mode: LeadValueFilterMode = "show",
): boolean {
  if (stageIds.length === 0) {
    return true;
  }
  const listed = typeof status === "string" && stageIds.includes(status);
  return normalizeLeadValueFilterMode(mode) === "hide" ? !listed : listed;
}

/** Null and empty response status count as the "none" choice. */
export function leadMatchesResponseStatusFilter(
  status: string | null | undefined,
  selected: ReadonlyArray<string>,
  mode: LeadValueFilterMode = "show",
): boolean {
  if (selected.length === 0) {
    return true;
  }
  const key = status == null || status === "" ? "none" : status;
  const listed = selected.includes(key);
  return normalizeLeadValueFilterMode(mode) === "hide" ? !listed : listed;
}

/**
 * Stages to keep. `null` means no stage filter.
 * Hide returns the complement; an empty complement matches nothing.
 */
export function includedStageIds(
  selected: ReadonlyArray<string>,
  allStageIds: ReadonlyArray<string>,
  mode: LeadValueFilterMode = "show",
): Array<string> | null {
  const ids = normalizeLeadStageIds(selected);
  if (ids.length === 0) {
    return null;
  }
  if (normalizeLeadValueFilterMode(mode) === "show") {
    return ids;
  }
  const hidden = new Set(ids);
  return allStageIds.filter((id) => !hidden.has(id));
}

/** Kanban RPC is include-only. An empty complement must not be sent as "all stages". */
export function stagesForKanbanQuery(
  selected: ReadonlyArray<string>,
  allStageIds: ReadonlyArray<string>,
  mode: LeadValueFilterMode = "show",
): Array<string> {
  const included = includedStageIds(selected, allStageIds, mode);
  if (included == null) {
    return [...allStageIds];
  }
  if (included.length === 0) {
    return [NO_MATCHING_STAGE_ID];
  }
  return included;
}

export function responseFilterNeedsClient(
  selected: ReadonlyArray<string>,
  mode: LeadValueFilterMode = "show",
): boolean {
  return selected.includes("none");
}

interface StageQuery<Q> {
  in(column: string, values: Array<string>): Q;
  not(column: string, operator: string, value: string | null): Q;
}

interface ResponseQuery<Q> extends StageQuery<Q> {
  is(column: string, value: null): Q;
  or(filter: string): Q;
}

/** Keep the caller's query builder and selected fields through filtering. */
export function applyLeadStageQuery<Q extends StageQuery<Q>>(
  query: Q,
  selected: ReadonlyArray<string>,
  mode: LeadValueFilterMode = "show",
  allStageIds?: ReadonlyArray<string>,
): Q {
  const ids = normalizeLeadStageIds(selected);
  if (ids.length === 0) {
    return query;
  }
  if (normalizeLeadValueFilterMode(mode) === "show") {
    return query.in("status", ids);
  }
  if (allStageIds && allStageIds.length > 0) {
    const visible = allStageIds.filter((id) => !ids.includes(id));
    return query.in(
      "status",
      visible.length > 0 ? visible : [NO_MATCHING_STAGE_ID],
    );
  }
  return query.not("status", "in", `(${ids.join(",")})`);
}

/**
 * Show keeps the existing include rules, including the none+others case that
 * stays unfiltered here and is applied on the client.
 * Hide drops the chosen values and, unless "none" is chosen, keeps nulls.
 */
export function applyResponseStatusFilter<Q extends ResponseQuery<Q>>(
  query: Q,
  selected: ReadonlyArray<string>,
  mode: LeadValueFilterMode = "show",
): Q {
  const keys = selected.filter((status) => status && status !== "none");
  const hasNone = selected.includes("none");
  if (!hasNone && keys.length === 0) {
    return query;
  }
  const hide = normalizeLeadValueFilterMode(mode) === "hide";

  if (!hide) {
    if (hasNone && keys.length === 0) {
      return query.is("response_status", null);
    }
    return hasNone ? query : query.in("response_status", keys);
  }

  if (hasNone && keys.length === 0) {
    return query.not("response_status", "is", null);
  }
  if (hasNone) {
    return query
      .not("response_status", "is", null)
      .not("response_status", "in", `(${keys.join(",")})`);
  }
  return query.or(
    `response_status.is.null,response_status.not.in.(${keys.join(",")})`,
  );
}

/** Prefer `stageIds`. Fall back to a legacy single `stageId`. */
export function leadStageIdsFromPreset(
  filters: { stageIds?: unknown; stageId?: unknown } | null | undefined,
): Array<string> {
  if (!filters) {
    return [];
  }
  if (Array.isArray(filters.stageIds)) {
    return normalizeLeadStageIds(filters.stageIds);
  }
  return normalizeLeadStageIds(filters.stageId);
}

/**
 * Persist the array, and a single `stageId` when exactly one stage is chosen
 * so an older client still opens that preset on the right stage.
 */
export function leadStagePresetFields(stageIds: ReadonlyArray<string>): {
  stageIds: Array<string>;
  stageId: string;
} {
  const ids = normalizeLeadStageIds(stageIds);
  return {
    stageIds: ids,
    stageId: ids.length === 1 ? ids[0] : "all",
  };
}
