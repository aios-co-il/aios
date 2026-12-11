import type { ProjectRouteDraft, ProjectRouteRow } from "./useProjectRoutes";

/** The form's fields; text lists are comma-separated, groups are their chat ids. */
export type ProjectRouteForm = {
  trigger_word: string;
  label: string;
  emoji: string;
  aliases: string;
  description: string;
  cloud_session_id: string;
  claude_project_id: string;
  allowed_phones: string;
  allowed_groups: Array<string>;
  is_default: boolean;
};

/** The form's free-text fields. */
export type ProjectRouteTextField = Exclude<
  keyof ProjectRouteForm,
  "allowed_groups" | "is_default"
>;

export const EMPTY_PROJECT_ROUTE_FORM: ProjectRouteForm = {
  trigger_word: "",
  label: "",
  emoji: "",
  aliases: "",
  description: "",
  cloud_session_id: "",
  claude_project_id: "",
  allowed_phones: "",
  allowed_groups: [],
  is_default: false,
};

/** A saved route as the form shows it. */
export function formOfRoute(route: ProjectRouteRow): ProjectRouteForm {
  return {
    trigger_word: route.trigger_word,
    label: route.label,
    emoji: route.emoji ?? "",
    aliases: route.aliases.join(", "),
    description: route.description ?? "",
    cloud_session_id: route.cloud_session_id,
    claude_project_id: route.claude_project_id ?? "",
    allowed_phones: route.allowed_phones.join(", "),
    allowed_groups: route.allowed_groups,
    is_default: route.is_default,
  };
}

/**
 * The row to save, or the reason the form cannot be saved. A session id may be pasted as the
 * cse_… id or a claude.ai/code link; the worker takes it as session_….
 */
export function draftOfForm(
  form: ProjectRouteForm,
): { draft: ProjectRouteDraft } | { error: string } {
  const trigger = form.trigger_word.trim();
  if (!/^\S{1,32}$/.test(trigger)) {
    return { error: "מילת ההפעלה היא מילה אחת, עד 32 תווים" };
  }
  const label = form.label.trim() || trigger;
  if (label.length > 32) {
    return { error: "התווית עד 32 תווים" };
  }
  const emoji = form.emoji.trim();
  if (emoji && !/^[^\s*[\]]{1,8}$/u.test(emoji)) {
    return { error: "הסמל הוא אימוג'י אחד, בלי רווחים" };
  }
  const session = sessionIdOf(form.cloud_session_id);
  if (!session) {
    return { error: "מזהה סשן לא תקין (session_… או cse_…)" };
  }
  const project = projectIdOf(form.claude_project_id);
  if (project === undefined) {
    return { error: "מזהה פרויקט לא תקין (chan_… או קישור לפרויקט)" };
  }
  return {
    draft: {
      trigger_word: trigger,
      label,
      emoji: emoji || null,
      aliases: listOf(form.aliases),
      description: form.description.trim() || null,
      cloud_session_id: session,
      claude_project_id: project,
      allowed_phones: listOf(form.allowed_phones),
      allowed_groups: form.allowed_groups,
      is_default: form.is_default,
    },
  };
}

/** The session id as the Claude CLI takes it, or null when the text holds none. */
function sessionIdOf(text: string): string | null {
  const path = text.trim().replace(/[?#].*$/, "");
  const last = path.split("/").filter(Boolean).at(-1) ?? "";
  const id = last.replace(/^cse_/, "session_");
  return /^session_[A-Za-z0-9]+$/.test(id) ? id : null;
}

/**
 * The project id (chan_…) of a pasted id or claude.ai/code/project link: null when the field is
 * empty, undefined when it holds something else.
 */
function projectIdOf(text: string): string | null | undefined {
  const path = text.trim().replace(/[?#].*$/, "");
  if (!path) {
    return null;
  }
  const last = path.split("/").filter(Boolean).at(-1) ?? "";
  return /^chan_[A-Za-z0-9]+$/.test(last) ? last : undefined;
}

/** The non-empty items of a comma-separated list. */
function listOf(text: string): Array<string> {
  return text
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}
