// Compose ONE concise WhatsApp report from a completed delegate_parallel batch,
// instead of firing a separate (truncated) message per subtask. Each subtask's
// output is a per-item finding (e.g. per-client pulse); we join them under their
// titles, capped to a WhatsApp-friendly length with a fair per-item budget.
export function buildBatchReport(batch: {
  total: number;
  completed: number;
  failed: number;
  tasks: Array<{
    title?: string | null;
    status: string;
    output?: string;
    error?: string | null;
  }>;
}): string {
  const MAX = 3800;
  const header = `סיכום מרוכז — ${batch.completed}/${batch.total} הושלמו${batch.failed ? `, ${batch.failed} נכשלו` : ""}:`;
  const perItemBudget = Math.max(
    200,
    Math.floor((MAX - header.length) / Math.max(1, batch.tasks.length)),
  );
  const sections = batch.tasks.map((t) => {
    const name = (t.title || "ללא כותרת").trim();
    if (t.status === "failed") {
      return `❌ ${name}: ${t.error || "נכשל"}`;
    }
    const body = (t.output || "").trim() || "—";
    const clipped =
      body.length > perItemBudget
        ? body.slice(0, perItemBudget - 1) + "…"
        : body;
    return `• ${name}:\n${clipped}`;
  });
  let msg = [header, ...sections].join("\n\n");
  if (msg.length > MAX) {
    msg = msg.slice(0, MAX - 1) + "…";
  }
  return msg;
}
