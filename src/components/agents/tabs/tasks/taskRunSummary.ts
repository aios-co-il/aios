import type { AgentTaskRow } from "./taskMeta";

/** "sent": the last run called a WhatsApp send tool; "no-send": it ran with output but sent nothing. */
export type SendStatus = "sent" | "no-send" | null;

const SEND_TOOLS = ["send_whatsapp_via_gateway", "send_message"];

/** The parts of `agent_tasks.result` the card reads; run-agent-task writes it. */
interface TaskResult {
  last_output?: unknown;
  output?: unknown;
  error?: unknown;
  tool_log?: unknown;
  tools?: unknown;
}

/** One tool call in the run's log. */
interface ToolCall {
  name?: unknown;
  tool?: unknown;
}

/** The last run's output and whether it sent a WhatsApp message. */
export function summarizeLastRun(task: AgentTaskRow): {
  lastOutput: unknown;
  sendStatus: SendStatus;
} {
  const result = (task.result || {}) as TaskResult;
  const lastOutput =
    result.last_output || result.output || result.error || null;
  const toolLog = result.tool_log || result.tools || [];
  const sentWa =
    Array.isArray(toolLog) &&
    toolLog.some((x: ToolCall | null) =>
      SEND_TOOLS.includes(String(x?.name || x?.tool || "")),
    );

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
