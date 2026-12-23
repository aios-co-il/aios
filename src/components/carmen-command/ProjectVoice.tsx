/**
 * How a Claude project shows in Carmen's chat (aios#1624): its symbol in place of Carmen's
 * avatar, "<label> עונה…" while it works, and a banner while the chat is with it.
 */
import type { Ref } from "react";
import { useCarmenIdentity } from "@/hooks/useCarmenIdentity";
import type { ProjectVoice } from "@/lib/projectChat";

/** The project's symbol, where Carmen's avatar would be. */
export function ProjectAvatar({ project }: { project: ProjectVoice }) {
  return (
    <span
      className="cc-msg-avatar flex items-center justify-center text-lg"
      title={project.label}
      aria-hidden
    >
      {project.emoji}
    </span>
  );
}

/** Shown in place of Carmen's hand-off line until the project answers. */
export function ProjectTyping({
  project,
  rowRef,
}: {
  project: ProjectVoice;
  rowRef?: Ref<HTMLDivElement>;
}) {
  return (
    <div ref={rowRef} className="cc-msg-row is-agent" role="status">
      <ProjectAvatar project={project} />
      <p className="cc-msg-bubble animate-pulse text-xs text-[var(--cc-text-dim)]">
        {project.label} עונה…
      </p>
    </div>
  );
}

/**
 * The top of the chat while it is with a project, and how to come back to Carmen. Hidden when
 * the project is the org's assistant herself (לילו in לילו's chat): there is no other to return to.
 */
export function ProjectFocusBanner({
  project,
}: {
  project: ProjectVoice | null;
}) {
  const { name } = useCarmenIdentity();
  if (!project || project.label === name) {
    return null;
  }
  return (
    <p
      className="flex shrink-0 items-center gap-2 border-b border-[var(--cc-line)] px-3 py-1.5 text-xs text-[var(--cc-text-dim)]"
      role="status"
    >
      <span aria-hidden>{project.emoji}</span>
      <span className="font-semibold text-[var(--cc-text)]">
        בשיחה עם {project.label}
      </span>
      <span>· כדי לחזור, כתבו &quot;{name}&quot;</span>
    </p>
  );
}
