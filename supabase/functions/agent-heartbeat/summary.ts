/** Format one heartbeat log summary from this pass's counts and anomaly titles. */
export function buildHeartbeatSummary(input: HeartbeatSummaryInput): string {
  const lines = [
    `סקירת Heartbeat - ${input.date}`,
    `משימות שנסקרו: ${input.reviewed}`,
    `משימות באיחור: ${input.overdue}`,
    `משימות חסומות (סוכן): ${input.stale}`,
    `🚨 חריגות חשבונות (24 שעות): ${input.anomalies.length}`,
    `פעולות שבוצעו: ${input.actions}`,
  ];

  if (input.anomalies.length > 0) {
    lines.push("", "חריגות שזוהו:");
    for (const task of input.anomalies.slice(0, 5)) {
      lines.push(`• ${task.title}`);
    }
  }

  return lines.join("\n");
}

type HeartbeatSummaryInput = {
  date: string;
  reviewed: number;
  overdue: number;
  stale: number;
  anomalies: Array<{ title: string }>;
  actions: number;
};
