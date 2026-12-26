// Whether a new agent task is a plain WhatsApp reminder, sent word for word to the chat it
// came from, or work for the agent. A brief that names a record or a condition ("check task
// <id>; if it is still open, remind Shanaya") is work: sent as a reminder, the requester got
// the raw instruction (23.12, DMM).

const REMINDER_WORDS = /תזכור|reminder|להזכיר|תזכר/i;
const RECORD_ID =
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i;
const CONDITION =
  /(^|[\s,.;:—-])(אם\s+(היא|הוא|זה|זו|המשימה|עדיין|לא|יש|אין)|if\s+(it|the|still|not))/i;

export type ReminderKind = "plain" | "agent_work" | "none";

/** The task's kind; `skills: ["reminder"]` marks a plain reminder on purpose. */
export function reminderKind(
  title: string,
  description: string,
  skills: Array<string>,
): ReminderKind {
  if (skills.includes("reminder")) {
    return "plain";
  }
  const text = `${title} ${description}`;
  if (!REMINDER_WORDS.test(text)) {
    return "none";
  }
  return RECORD_ID.test(text) || CONDITION.test(text) ? "agent_work" : "plain";
}
