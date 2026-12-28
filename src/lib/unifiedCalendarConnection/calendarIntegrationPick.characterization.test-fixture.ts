import type { WorkspaceIntegration } from "./types";

const INTEGRATION_TYPES = [
  "google_calendar",
  "google calendar",
  "microsoft_outlook",
  "crm",
  "slack",
  "hubspot",
] as const;

const NAMES = [
  "Google Calendar",
  "Outlook",
  "Tasks",
  "Unified Calendar",
  "Other",
] as const;

const CATEGORIES = [
  ["calendar", "scheduling"],
  ["crm"],
  ["passthrough"],
  ["calendar"],
  ["messaging"],
] as const;

/** Deterministic integration list from seed (develop pick/rank behaviour). */
export function integrationGridCase(seed: number): Array<WorkspaceIntegration> {
  const count = (seed % 5) + 1;
  const list: Array<WorkspaceIntegration> = [];

  for (let i = 0; i < count; i++) {
    const mix = seed * 31 + i * 17;
    list.push({
      name: NAMES[mix % NAMES.length],
      type: INTEGRATION_TYPES[mix % INTEGRATION_TYPES.length],
      icon_url: mix % 3 === 0 ? `https://icons.test/${mix}` : null,
      categories: [...CATEGORIES[mix % CATEGORIES.length]],
    });
  }

  return list;
}

export const CALLBACK_PATH_SEEDS = [
  "/t/acme-org/calendar",
  "/t/other/dashboard",
  "/calendar",
  "/auth",
  "/t/slug-with-dash/settings/integrations",
] as const;
