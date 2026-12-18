import { readTaskResult } from "./taskResult";
import type { AgentTaskRow } from "./taskMeta";

/** "sent": the last run called a WhatsApp send tool; "no-send": it ran with output but sent nothing. */
export type SendStatus = "sent" | "no-send" | null;

const SEND_TOOLS = ["send_whatsapp_via_gateway", "send_message"];

/** The last run's output and whether it sent a WhatsApp message. */
export function summarizeLastRun(task: AgentTaskRow): {
  lastOutput: unknown;
  sendStatus: SendStatus;
} {
  const result = readTaskResult(task.result);
  const lastOutput =
    result.last_output || result.output || result.error || null;
  const toolLog = result.tool_log || result.tools || [];
  const sentWa =
    Array.isArray(toolLog) &&
    toolLog.some((x) => SEND_TOOLS.includes(String(x?.name || x?.tool || "")));

  return { lastOutput, sendStatus: sendStatusOf(task, sentWa, lastOutput) };
}

/** Only a task that ran gets a send status. */
function sendStatusOf(
  task: AgentTaskRow,
  sentWa: boolean,
  lastOutput: unknown,
): SendStatus {
  if (!task.last_run) {
    return null;
  }

  if (sentWa) {
    return "sent";
  }

  return lastOutput ? "no-send" : null;
}

/** An ISO time as a short weekday, date and hour in Israel time, or null. */
export function formatIsraelTime(iso: string | null) {
  return iso
    ? new Intl.DateTimeFormat("he-IL", {
        weekday: "short",
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Jerusalem",
      }).format(new Date(iso))
    : null;
}
