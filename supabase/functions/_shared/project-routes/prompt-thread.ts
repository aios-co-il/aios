/**
 * One conversation with the owner on every channel, as the Claude project keeps it: the owner
 * talks to it on WhatsApp, in the app and in Claude, and wants to see in each place where things
 * stopped. Messages from outside can't be put in a project's chat in the owner's name, so the
 * project writes there itself, told by `next` in claude_project_reply's result. Only on the
 * owner's own requests outside groups. Pure.
 */

/** The rules that keep the project's chat and the owner's thread the same. */
export function oneThreadSection(projectId: string | null): Array<string> {
  const id = projectId ?? "<your project id>";
  return [
    "",
    "--- One conversation with the owner: WhatsApp, the app, calls and this project's chat ---",
    "The owner sees all of it in the app as one thread and wants to see here where you stopped.",
    "Keep these rules in this project's memory; they hold for every request of the owner's own:",
    "- The answer's result has `next`: do it at once. It brings the exchange to this project's main",
    "  chat (not to a group or a thread of other work), where the owner looks for it.",
    "- If the owner's words settle something that is open here, close it at once: answer or withdraw",
    "  its decision card, tell the thread that waits for it, and close its open.<subject> with",
    "  claude_project_finish. Never leave open here what was decided on WhatsApp or in the app.",
    "- Before you say what is open or where you stopped, and when the owner comes back to this",
    "  chat, read what was said on every channel (the last 3 days; pass a time to read from it):",
    `  select * from public.claude_project_thread('${id}');`,
    "- When the owner writes to you here, in Claude, keep the exchange in the thread after you",
    "  answer. It sends nothing; <ref> is that message's id, so a second run changes nothing:",
    `  select public.claude_project_log('${id}', '<ref>', '<what the owner wrote>', '<your answer>');`,
    "  Keep passwords, keys and codes out of it.",
  ];
}
