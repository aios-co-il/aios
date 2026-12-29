import { useProjectRoutes } from "@/components/agents/tabs/project-routes/useProjectRoutes";
import { expectedProject } from "@/lib/projectChat";
import { ProjectTyping } from "./ProjectVoice";
import { ThinkingGalaxy } from "./ThinkingGalaxy";

interface WaitingRowProps {
  tenantId: string | null;
  messages: Parameters<typeof expectedProject>[0];
  /** This chat's turn is running. */
  busy: boolean;
  /** A message is on its way, before its turn is known to run. */
  sending: boolean;
  /** The answer already streams in. */
  answering: boolean;
  /** The message went to the main agent, who may hand it to a project. */
  toMainAgent: boolean;
  /** Carmen works in the user's browser. */
  browserStep: boolean;
}

/** What the chat shows until the answer starts: her checking when a project will answer, or that she thinks. */
export function WaitingRow({
  tenantId,
  messages,
  busy,
  sending,
  answering,
  toMainAgent,
  browserStep,
}: WaitingRowProps) {
  const { data: routes } = useProjectRoutes(tenantId);
  if (answering || !(busy || sending)) {
    return null;
  }

  const project =
    toMainAgent && !browserStep && routes
      ? expectedProject(messages, routes)
      : null;
  if (project) {
    return <ProjectTyping project={project} />;
  }
  if (!busy) {
    return null;
  }
  return (
    <div className="flex items-center justify-center gap-2 py-2">
      <ThinkingGalaxy />
      {browserStep && (
        <span className="text-xs text-[var(--cc-text-dim)]" aria-live="polite">
          עובדת בדפדפן שלך…
        </span>
      )}
    </div>
  );
}
