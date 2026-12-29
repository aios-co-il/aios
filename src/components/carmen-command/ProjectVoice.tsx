/**
 * How a Claude project shows in Carmen's chat (aios#1624): its symbol in place of Carmen's
 * avatar, the assistant at work until it answers, and a banner while the chat is with it. A
 * project that carries the assistant's own name (לילו in לילו's chat) is her: same face, no label.
 */
import type { Ref } from "react";
import { useCarmenIdentity } from "@/hooks/useCarmenIdentity";
import type { ProjectVoice } from "@/lib/projectChat";
import { CarmenAvatar } from "@/components/carmen/CarmenAvatar";
import {
  assistantLine,
  useAssistantVoice,
} from "@/components/shared/assistantVoice";

/** The project's symbol where Carmen's avatar would be; her own face when the project is her. */
export function ProjectAvatar({ project }: { project: ProjectVoice }) {
  const identity = useCarmenIdentity();
  if (project.label === identity.name) {
    return (
      <CarmenAvatar
        skin={identity.activeSkin}
        image={identity.image}
        name={identity.name}
        custom={identity.custom}
        signedStorage={identity.portraitSignedStorage}
      />
    );
  }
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

/** The three dots bounce one after the other. */
const DOT_DELAYS = [
  "[animation-delay:-0.3s]",
  "[animation-delay:-0.15s]",
  "[animation-delay:0s]",
];

/** The assistant at work, in place of the hand-off line until the answer arrives. */
export function ProjectTyping({
  project,
  rowRef,
}: {
  project: ProjectVoice;
  rowRef?: Ref<HTMLDivElement>;
}) {
  const voice = useAssistantVoice();
  return (
    <div ref={rowRef} className="cc-msg-row is-agent" role="status">
      <ProjectAvatar project={project} />
      <p className="cc-msg-bubble flex items-center gap-2">
        {assistantLine("אני {בודקת|בודק} את זה", voice)}
        <span className="flex gap-1" aria-hidden>
          {DOT_DELAYS.map((delay) => (
            <span
              key={delay}
              className={`h-1.5 w-1.5 animate-bounce rounded-full bg-current motion-reduce:animate-none ${delay}`}
            />
          ))}
        </span>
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
