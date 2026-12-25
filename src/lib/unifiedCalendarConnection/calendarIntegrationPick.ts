import { normalize } from "./normalize";
import type { WorkspaceIntegration } from "./types";

export function isCalendarCandidate(integration: WorkspaceIntegration) {
  const values = [
    integration.name,
    integration.type,
    ...integration.categories,
  ].map(normalize);
  return values.some((value) => value.includes("calendar"));
}

export function rankCalendarCandidate(integration: WorkspaceIntegration) {
  const haystack = [
    integration.name,
    integration.type,
    ...integration.categories,
  ]
    .map(normalize)
    .join(" ");

  let score = 0;

  if (haystack.includes("google_calendar")) {
    score += 10;
  }
  if (haystack.includes("google calendar")) {
    score += 8;
  }
  if (haystack.includes("google")) {
    score += 5;
  }
  if (haystack.includes("calendar")) {
    score += 3;
  }

  return score;
}

export function pickBestCalendarIntegration(
  integrations: Array<WorkspaceIntegration>,
) {
  const candidates = integrations.filter(isCalendarCandidate);

  if (!candidates.length) {
    return null;
  }

  return [...candidates].sort(
    (a, b) => rankCalendarCandidate(b) - rankCalendarCandidate(a),
  )[0];
}

export function calendarCategoryForIntegration(
  integration: WorkspaceIntegration,
) {
  return (
    integration.categories.find((value) =>
      normalize(value).includes("calendar"),
    ) ??
    integration.categories[0] ??
    "calendar"
  );
}
