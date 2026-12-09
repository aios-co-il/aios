/**
 * A Claude project speaking in Carmen's app chat (aios#1624): its replies carry its own symbol
 * and name, and Carmen's "העברתי ל-…" line becomes "<label> עונה…" until the answer arrives.
 */
import {
  type ProjectVoice,
  projectEmoji,
  sentLineProject,
} from "../../supabase/functions/_shared/project-routes/hand-off-line.ts";

export type { ProjectVoice };

/** The minimum of a chat message these rules read. */
type ChatLine = { role: string; content?: string; project?: ProjectVoice };

/** The "<symbol> *label*" line a project's stored reply opens with. */
const HEADER = /^(\S+) \*([^*\n]+)\*\n/u;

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
