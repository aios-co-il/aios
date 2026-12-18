/** When a task runs: right away, at one time, or on a schedule. */
export type When = "now" | "at" | "recurring";

/** The task modes the picker offers; other stored modes are kept as they are. */
export const MODES: Array<{ value: string; label: string }> = [
  { value: "none", label: "כללי" },
  { value: "analyst", label: "ניתוח נתונים" },
  { value: "sales", label: "מכירות" },
  { value: "copywriting", label: "קופירייטינג" },
  { value: "support", label: "שירות" },
  { value: "scheduler", label: "תזמונים" },
  { value: "onboarding", label: "קליטת לקוחות" },
];

/** An ISO time as a `datetime-local` input value in the browser's zone. */
export function toLocalInput(iso: string | null | undefined) {
  if (!iso) {
    return "";
  }
  const d = new Date(iso);
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60_000).toISOString().slice(0, 16);
}

/** A run time for the info box, in Israel time. */
export function fmt(iso: string | null | undefined) {
  if (!iso) {
    return "—";
  }
  return new Date(iso).toLocaleString("he-IL", {
    timeZone: "Asia/Jerusalem",
    weekday: "short",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
