import { useEntryCounts } from "./useEntryCounts";

/**
 * How many times the automation was entered. Renders nothing until the count
 * is known, or for an automation of another org, whose runs are not readable.
 */
export function EntryCount({ automationId }: { automationId: string }) {
  const { data: counts } = useEntryCounts();
  const count = counts?.get(automationId);
  if (count === undefined) {
    return null;
  }
  return (
    <span
      className="text-[11px] text-muted-foreground whitespace-nowrap"
      title="כמה פעמים נכנסו לאוטומציה, בלי הרצות בדיקה"
    >
      כניסות: {count.toLocaleString("he-IL")}
    </span>
  );
}
