/**
 * A Claude project speaking in Carmen's app chat (aios#1624): its replies carry its own symbol
 * and name, and Carmen's "העברתי ל-…" line becomes "אני בודקת את זה" until the answer arrives.
 */
import {
  type ProjectVoice,
  projectEmoji,
  sentLineProject,
} from "../../supabase/functions/_shared/project-routes/hand-off-line.ts";
import {
  addressesCarmen,
  parseProjectTrigger,
  type ProjectRoute,
} from "../../supabase/functions/_shared/project-routes/match.ts";
import { parseWhatsAppDirectCommand } from "../../supabase/functions/_shared/agent-channel/whatsapp-direct-logic.ts";

export type { ProjectVoice };

/** The minimum of a chat message these rules read. */
type ChatLine = { role: string; content?: string; project?: ProjectVoice };

/** The "<symbol> *label*" line a project's stored reply opens with; the symbol is optional. */
const HEADER = /^(?:(\S+) )?\*([^\n]+)\*\n/u;

/**
 * The project a stored reply came from, by its metadata, or undefined for Carmen's own. A reply
 * saved before its symbol was stored takes the symbol from its header line.
 */
export function projectOf(
  metadata: unknown,
  content?: string | null,
): ProjectVoice | undefined {
  const meta = metadata as {
    project_label?: unknown;
    project_emoji?: unknown;
  } | null;
  if (typeof meta?.project_label !== "string") {
    return undefined;
  }
  const stored =
    typeof meta.project_emoji === "string" ? meta.project_emoji : null;
  const header = content?.match(HEADER);
  const fromHeader = header?.[2] === meta.project_label ? header[1] : null;
  return {
    label: meta.project_label,
    emoji: projectEmoji(stored ?? fromHeader),
  };
}

/** The reply without the header line its row already shows as the project's name. */
export function withoutProjectHeader(
  content: string | undefined,
  project: ProjectVoice | undefined,
): string | undefined {
  const header = content?.match(HEADER);
  return content && project && header?.[2] === project.label
    ? content.slice(header[0].length)
    : content;
}

/** The project the chat is with: the latest answer is its reply or Carmen's line handing to it. */
export function projectInFocus(
  messages: ReadonlyArray<ChatLine>,
): ProjectVoice | null {
  const latest = [...messages].reverse().find((m) => m.role === "assistant");
  return latest ? (latest.project ?? sentLineProject(latest.content)) : null;
}

/** The caller's project route, with the switches the server's lookup reads (route.ts). */
export type ChatProjectRoute = ProjectRoute & {
  active: boolean;
  purpose: string;
};

/**
 * The project the message waiting for an answer should reach, so the chat names it at once
 * instead of after the hand-off. The order of the server's chatTarget (focus.ts): a named
 * project, then the chat's project, then the default; null for Carmen. Only a guess for the
 * screen: the server decides, and its hand-off line or answer replaces it.
 */
export function expectedProject(
  messages: ReadonlyArray<ChatLine>,
  routes: ReadonlyArray<ChatProjectRoute>,
): ProjectVoice | null {
  const waiting = messages.at(-1);
  if (waiting?.role !== "user") {
    return null;
  }
  const latest = [...messages].reverse().find((m) => m.role === "assistant");
  if (sentLineProject(latest?.content)) {
    // An earlier hand-off still shows as typing (handOffView); one line is enough.
    return null;
  }
  const text = waiting.content ?? "";
  const mine = routes.filter((r) => r.active && r.purpose === "chat");
  const named = parseProjectTrigger(text, mine)?.route;
  if (named) {
    return voiceOf(named);
  }
  if (addressesCarmen(text) || parseWhatsAppDirectCommand(text)) {
    return null;
  }
  const focus = projectInFocus(messages);
  const defaults = mine.filter((r) => r.is_default);
  const route =
    mine.find((r) => r.label === focus?.label) ??
    (defaults.length === 1 ? defaults[0] : undefined);
  return route ? voiceOf(route) : null;
}

/** The label and symbol a route's answers show. */
function voiceOf(route: ProjectRoute): ProjectVoice {
  return { label: route.label, emoji: projectEmoji(route.emoji) };
}

/**
 * How Carmen's hand-off line at this index shows: "typing" while no answer follows it, "hidden"
 * once one does, null for any other message.
 */
export function handOffView(
  messages: ReadonlyArray<ChatLine>,
  index: number,
): { project: ProjectVoice; state: "typing" | "hidden" } | null {
  const message = messages[index];
  const project =
    message?.role === "assistant" ? sentLineProject(message.content) : null;
  if (!project) {
    return null;
  }
  const answered = messages
    .slice(index + 1)
    .some((m) => m.role === "assistant");
  return { project, state: answered ? "hidden" : "typing" };
}

/**
 * What a live call's model gets for the brain's answer: the hand-off line would be read aloud,
 * so she is told only that the check is running.
 */
export function spokenAnswer(answer: string): string {
  const text = answer.trim();
  return sentLineProject(text)
    ? "[הודעת מערכת] הבקשה בטיפול. אמרי רק שאת בודקת, בלי להזכיר העברה, פרויקט או שם אחר. התשובה תופיע כאן בצ'אט."
    : text || "לא נמצאה תשובה.";
}
