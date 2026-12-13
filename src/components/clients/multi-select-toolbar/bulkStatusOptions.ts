/** The client statuses the multi-select toolbar can set, with their dot colours. */
export const STATUS_OPTIONS = [
  { value: "active", label: "פעיל", color: "bg-status-active" },
  { value: "onboarding", label: "בקליטה", color: "bg-brand-accent/40" },
  { value: "paused", label: "מושהה", color: "bg-status-progress" },
  { value: "ended", label: "הסתיים", color: "bg-muted-foreground" },
] as const;

export type BulkClientStatus = (typeof STATUS_OPTIONS)[number]["value"];
