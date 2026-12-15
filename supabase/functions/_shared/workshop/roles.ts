/**
 * Who works on a workshop request. Static creative goes to the designer, a film's concepts and
 * script to the copywriter (until the user approves the script), generated films to the producer,
 * and a film cut from the user's own materials to the video editor. The server decides before Carmen acts and pins that role's skin, so the right
 * specialist answers. Every role gets every workshop tool (workshopToolOffered, blocked-tools.ts).
 */
import { asksForLanding } from "./landing/kind.ts";
import {
  aboutCarmen,
  asksForStatic,
  bareReply,
  EDITOR,
  FILM_NOUN,
  firstOtherDeliverable,
  STATIC_DELIVERABLE,
  STATIC_HINT,
  VIDEO,
} from "./role-words.ts";

export type WorkshopRole = "designer" | "copywriter" | "producer" | "editor";

/**
 * The open project: a film or not, whether it is cut from the user's materials, whether the user
 * picked one of its scenes on the board (the workshop context names its scene_id), and whether
 * the film is still being written (no scenes and no approved script: role-project.ts).
 */
export type ProjectKind = {
  video: boolean;
  edit: boolean;
  scene?: boolean;
  writing?: boolean;
  /** A landing page project: its copy and style are the copywriter's, whatever the message says. */
  landing?: boolean;
};

/** The ai_skills row with the role's instructions. */
export const ROLE_SKILL: Record<WorkshopRole, string> = {
  designer: "workshop_designer",
  copywriter: "workshop_copywriter",
  producer: "workshop_producer",
  editor: "workshop_editor",
};

/** The public persona (skin-roles.ts) whose portrait and name the chat shows. */
export const ROLE_PERSONA: Record<WorkshopRole, string> = {
  designer: "creative_direct",
  copywriter: "copywriter",
  producer: "video_director",
  editor: "video_editor",
};

/**
 * Who works on a film: the video editor for one cut from the user's materials, the copywriter
 * while its concepts and script are written, then the producer.
 */
function filmRole(project: ProjectKind | null): WorkshopRole {
  if (project?.edit) {
    return "editor";
  }
  return project?.writing ? "copywriter" : "producer";
}

/**
 * The current skin's role, carried on. The copywriter works only on a film being written; past
 * that stage her film continues with the producer, and work outside a film is routed afresh.
 */
function currentRole(
  current: string | null | undefined,
  project: ProjectKind | null,
) {
  const role = roleOfPersona(current);
  if (role === "copywriter" && project?.landing) {
    return role;
  }
  if (role === "copywriter" && !project?.writing) {
    return project?.video ? "producer" : null;
  }
  return role;
}

/** The role a persona slug (the chat's current skin) stands for, if any. */
export function roleOfPersona(slug: string | null | undefined) {
  const entry = Object.entries(ROLE_PERSONA).find(
    ([role, persona]) =>
      persona === slug || ROLE_SKILL[role as WorkshopRole] === slug,
  );
  return entry ? (entry[0] as WorkshopRole) : null;
}

/**
 * The role for this message. Editing words win (a film from materials), then film words, then a
 * new static deliverable. Otherwise the open project decides (a film stays with its producer or
 * editor, so "תשני את התמונה בסצנה 2" does not go to the designer), then the current role.
 * A scene picked on the board keeps the film's specialist, who changes it (workshop_update_scene):
 * a skin's line naturally says "פוסטים" or "מודעות". A question about Carmen herself keeps the
 * current role, or none (the workshop's own persona): it is answered, not briefed. So does a bare
 * yes or no on a board with no project or role yet.
 */
export function workshopRole(
  message: string,
  current: string | null | undefined,
  project: ProjectKind | null = null,
): WorkshopRole | null {
  const text = String(message ?? "");
  if (aboutCarmen(text)) {
    return currentRole(current, project);
  }
  // A landing page is written, not designed or filmed: an open one stays with the copywriter,
  // and a request for a new one starts with her.
  if (project?.landing || asksForLanding(text, firstOtherDeliverable(text))) {
    return "copywriter";
  }
  if (EDITOR.test(text)) {
    return "editor";
  }
  if (VIDEO.test(text)) {
    return filmRole(project);
  }
  if (project?.video && project.scene && !asksForStatic(text)) {
    return filmRole(project);
  }
  // "סרט לסטורי" is a film, "פוסט על הסרט" a post: the word that comes first is the deliverable.
  const film = text.search(FILM_NOUN);
  const still = text.search(STATIC_DELIVERABLE);
  if (film >= 0 && (still < 0 || film < still)) {
    return filmRole(project);
  }
  if (still >= 0) {
    return "designer";
  }
  if (project?.video) {
    return filmRole(project);
  }
  if (project && STATIC_HINT.test(text)) {
    return "designer";
  }
  if (STATIC_HINT.test(text) && !roleOfPersona(current)) {
    return "designer";
  }
  // With no project and no specialist yet, a bare yes or no answers the workshop's own persona
  // (say, a dev task she offered after a question about herself), not a designer's brief.
  if (!project && !roleOfPersona(current) && bareReply(text)) {
    return null;
  }
  return currentRole(current, project) ?? "designer";
}
