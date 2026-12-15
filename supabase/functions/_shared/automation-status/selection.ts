// Status kinds and the "<kind>:<value>" selection strings the automation
// screens store, so a funnel stage and a response status with the same key
// stay apart.

export const AUTOMATION_STATUS_KINDS = [
  "response_status",
  "pipeline_stage",
  "task_status",
  "client_status",
  "onboarding_status",
] as const;

export type AutomationStatusKind = (typeof AUTOMATION_STATUS_KINDS)[number];

export const STATUS_CHANGE_TRIGGERS = [
  "lead_status_changed",
  "task_status_changed",
  "client_status_changed",
  "onboarding_status_changed",
] as const;

export const TASK_STATUS_OPTIONS = [
  { value: "open", label: "פתוח" },
  { value: "in_progress", label: "בתהליך" },
  { value: "done", label: "הושלם" },
];

export const CLIENT_STATUS_OPTIONS = [
  { value: "active", label: "פעיל" },
  { value: "onboarding", label: "בקליטה" },
  { value: "paused", label: "מושהה" },
  { value: "ended", label: "הסתיים" },
];

export const ONBOARDING_STATUS_OPTIONS = [
  { value: "research_meeting", label: "פגישת מחקר" },
  { value: "receiving_access", label: "קבלת גישות" },
  { value: "setup_and_content", label: "הקמה ותוכן" },
  { value: "campaign_live", label: "קמפיין באוויר" },
];

export type StatusStageScope = "lead" | "task" | "client" | "onboarding";

/** Whether the value is one of the status kinds. */
export function isAutomationStatusKind(
  value: unknown,
): value is AutomationStatusKind {
  return (
    typeof value === "string" &&
    (AUTOMATION_STATUS_KINDS as ReadonlyArray<string>).includes(value)
  );
}

/** "<kind>:<value>". */
export function encodeStatusSelection(
  kind: AutomationStatusKind,
  value: string,
): string {
  return `${kind}:${value}`;
}

/** The kind and value of a selection; a value without a known kind keeps the whole string. */
export function decodeStatusSelection(encoded: string | null | undefined): {
  kind: AutomationStatusKind | null;
  value: string;
} {
  const raw = String(encoded ?? "");
  const separator = raw.indexOf(":");
  if (separator > 0) {
    const kind = raw.slice(0, separator);
    if (isAutomationStatusKind(kind)) {
      return { kind, value: raw.slice(separator + 1) };
    }
  }
  return { kind: null, value: raw };
}

/** A stored value as a selection: its own kind, else the one option that has it, else as stored. */
export function resolveStoredStatusSelection(
  stored: string,
  options: Array<{ kind: AutomationStatusKind; value: string }>,
): string {
  const decoded = decodeStatusSelection(stored);
  if (decoded.kind) {
    return encodeStatusSelection(decoded.kind, decoded.value);
  }
  const matches = options.filter((option) => option.value === stored);
  if (matches.length === 1) {
    return encodeStatusSelection(matches[0].kind, matches[0].value);
  }
  return stored;
}
