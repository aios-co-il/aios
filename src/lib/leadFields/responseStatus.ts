import { compactText } from "./compactText";

export type LeadStatusLike = {
  status_key: string;
  label: string;
  color?: string | null;
};

/** The standard response-status key a loosely written label stands for. */
function aliasResponseStatusKey(normalized: string): string | null {
  if (/איןמענה4|noanswer4/.test(normalized)) {
    return "no_answer_4";
  }
  if (/איןמענה3|noanswer3/.test(normalized)) {
    return "no_answer_3";
  }
  if (/איןמענה2|noanswer2/.test(normalized)) {
    return "no_answer_2";
  }
  if (/איןמענה|איןעמנה|ללאמענה|לאענה|noanswer/.test(normalized)) {
    return "no_answer_1";
  }
  if (/מכחיש/.test(normalized) || normalized === "deniescontact") {
    return "denies_contact";
  }
  if (
    /לארלוונטי|לאלרוונטי|לארלווטני/.test(normalized) ||
    normalized === "notrelevant"
  ) {
    return "not_relevant";
  }
  if (/בעבודה/.test(normalized) || normalized === "inprogress") {
    return "in_progress";
  }
  return null;
}

/** The tenant's response-status key for a stored or imported value. */
export function resolveResponseStatusKey(
  value: string | null | undefined,
  statuses: Array<LeadStatusLike> = [],
): string | null {
  if (!value || !value.trim() || value === "none") {
    return null;
  }
  const trimmed = value.trim();
  const normalized = compactText(trimmed);

  const byKey = statuses.find(
    (s) => s.status_key === trimmed || compactText(s.status_key) === normalized,
  );
  if (byKey) {
    return byKey.status_key;
  }

  const byLabel = statuses.find((s) => compactText(s.label) === normalized);
  if (byLabel) {
    return byLabel.status_key;
  }

  const aliased = aliasResponseStatusKey(normalized);
  if (aliased) {
    const exact = statuses.find((s) => s.status_key === aliased);
    if (exact) {
      return exact.status_key;
    }
    if (aliased.startsWith("no_answer")) {
      const numbered = statuses.find((s) => s.status_key === aliased);
      if (numbered) {
        return numbered.status_key;
      }
      const anyNoAnswer =
        statuses.find((s) => s.status_key.startsWith("no_answer")) ||
        statuses.find((s) => /אין.?מענה|ללא.?מענה|no.?answer/i.test(s.label));
      if (anyNoAnswer) {
        return anyNoAnswer.status_key;
      }
    }
    return aliased;
  }

  return null;
}

/** Find a matching row while preserving the caller's status fields. */
export function findLeadStatus<TStatus extends LeadStatusLike>(
  value: string | null | undefined,
  statuses: Array<TStatus>,
): TStatus | undefined {
  const key = resolveResponseStatusKey(value, statuses);
  if (!key) {
    return undefined;
  }
  return statuses.find((s) => s.status_key === key);
}

/** The select value for a stored status: its key, or the raw value. */
export function responseStatusSelectValue(
  value: string | null | undefined,
  statuses: Array<LeadStatusLike>,
): string {
  if (!value || value === "none") {
    return "none";
  }
  return resolveResponseStatusKey(value, statuses) || value;
}

/** Raw stored value to render as a SelectItem when it isn't in `statuses`. */
export function unmatchedResponseStatusValue(
  value: string | null | undefined,
  statuses: Array<LeadStatusLike>,
): string | null {
  if (!value || value === "none") {
    return null;
  }
  const resolved = resolveResponseStatusKey(value, statuses);
  if (resolved && statuses.some((s) => s.status_key === resolved)) {
    return null;
  }
  return value;
}
