import { useCarmenIdentity } from "@/hooks/useCarmenIdentity";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { CarmenChatBar, CarmenChatBarHandle } from "./CarmenChatBar";
import { BrainRouteSelector } from "./BrainRouteSelector";
import { useBrainChannel } from "./useBrainChannel";
import { useSystemFixContext } from "@/hooks/useSystemFixContext";
import type { CarmenFaceState } from "./carmenFaceState";
import { CommandCenterSidecarHeader } from "./CommandCenterSidecarHeader";
import { CarmenSessionPortrait } from "./CarmenSessionPortrait";
import { CommandCenterExpandButton } from "./CommandCenterExpandButton";
import { useSidecarSessionDefaults } from "./useSidecarSessionDefaults";
import { useCarmenChoicesRealtime } from "./choices/useCarmenChoicesRealtime";
import { useExtensionPanel } from "./useExtensionPanel";
import { OwnClaudeThread } from "./project-thread/OwnClaudeThread";
import { ProjectPickRow } from "./project-thread/ProjectPickRow";
import { useProjectRoutes } from "@/components/agents/tabs/project-routes/useProjectRoutes";
import { pickableRoutes } from "@/lib/chatProjectPick";
import { WorkshopModeToggle } from "@/components/workshop/WorkshopModeToggle";
import { useOpenWorkshopProject } from "@/components/workshop/useOpenWorkshopProject";
import { isMainAgentChat } from "../../../supabase/functions/_shared/carmen/main-chat.ts";
import "@/components/carmen-command/command-center.css";

interface CommandCenterSidecarProps {
  onClose?: () => void;
  className?: string;
  session?: boolean;
  /** Carmen opened as a full page instead of the side column. */
  page?: boolean;
  headerActions?: ReactNode;
}

/**
 * Persistent sidecar panel: Carmen text chat with live screen context for system fixes.
 */
export function CommandCenterSidecar({
  onClose,
  className,
  session = false,
  page = false,
  headerActions,
}: CommandCenterSidecarProps) {
  const identity = useCarmenIdentity();
  const contextMetadata = useSystemFixContext();
  const tenantId = contextMetadata.tenant_id ?? null;
  // Framed by the Chrome extension's side panel, the chat sends the tab beside it instead,
  // and may run browser steps through the panel, which checks it is signed in as this user.
  const { userId } = useCurrentUser();
  const extension = useExtensionPanel(userId);
  const brain = useBrainChannel(tenantId);
  // The selector waits for the real list, so it never flashes where there is nothing to choose.
  const choosesBrain = brain.routesReady && !isMainAgentChat(brain.routes);
  // The workshop board's open project: the chat shows its automatic / semi-automatic switch.
  const workshopProjectId = useOpenWorkshopProject();
  // The user's own Claude projects (RLS shows nobody else's): the picker is theirs to use.
  const { data: projectRows } = useProjectRoutes(tenantId);
  const projects = pickableRoutes(projectRows);
  const [projectId, setProjectId] = useState<string | null>(null);
  const picked = projects.find((route) => route.id === projectId) ?? null;
  const projectTrigger = picked?.trigger_word ?? null;
  const chatBrain = useMemo(
    () => ({ ...brain, projectTrigger }),
    [brain, projectTrigger],
  );
  const chatRef = useRef<CarmenChatBarHandle>(null);
  const [faceState, setFaceState] = useState<CarmenFaceState>("idle");
  const audioLevelRef = useRef(0);
  useSidecarSessionDefaults(session);
  useCarmenChoicesRealtime(tenantId);

  return (
    <div
      dir="rtl"
      data-face-state={faceState}
      className={`${session ? "carmen-session-panel" : ""} cc-sidecar cc-root flex h-full min-h-0 flex-col overflow-hidden font-heebo ${className ?? ""}`}
    >
      <CommandCenterSidecarHeader
        session={session}
        name={identity.name}
        path={contextMetadata.path}
        onToggleHistory={() => chatRef.current?.toggleHistory()}
        onClose={onClose}
        actions={headerActions}
        expand={
          session && !page ? (
            <CommandCenterExpandButton name={identity.name} onOpen={onClose} />
          ) : undefined
        }
        subtitle={page ? "מסך מלא" : undefined}
      />

      {brain.noBrainAccess && (
        <p className="m-3 rounded-lg border border-[var(--cc-line)] p-3 text-center text-sm text-[var(--cc-text-dim)]">
          אין לך הרשאה לאף מוח של {identity.name}. אפשר לבקש גישה ממנהל המערכת.
        </p>
      )}
      <div
        className={`carmen-session-chat flex min-h-0 flex-1 flex-col overflow-hidden p-2${page ? " mx-auto w-full max-w-4xl" : ""}`}
      >
        <CarmenChatBar
          ref={chatRef}
          tenantId={tenantId}
          brain={chatBrain}
          onFaceState={setFaceState}
          audioLevelRef={audioLevelRef}
          mode="sidecar"
          startFresh={session}
          wide={page}
          contextMetadata={extension.tabContext ?? contextMetadata}
          browserPanel={extension.panel}
          emptyChatPortrait={
            session ? (
              <CarmenSessionPortrait faceState={faceState} />
            ) : undefined
          }
          composerAccessory={
            session || workshopProjectId ? (
              <div className="flex w-full flex-col gap-2">
                {session && projects.length > 0 ? (
                  <ProjectPickRow
                    routes={projects}
                    value={picked?.id ?? null}
                    onChange={setProjectId}
                  />
                ) : session ? (
                  <OwnClaudeThread tenantId={tenantId} />
                ) : null}
                {session && choosesBrain ? (
                  <div className="grid w-full gap-2">
                    <BrainRouteSelector
                      routes={brain.routes}
                      value={brain.selected.id}
                      status={brain.status}
                      externalUrl={brain.externalUrl}
                      onChange={brain.pickRoute}
                      compact
                      className="min-w-0"
                    />
                  </div>
                ) : null}
                {workshopProjectId ? (
                  <WorkshopModeToggle
                    tenantId={tenantId}
                    projectId={workshopProjectId}
                  />
                ) : null}
              </div>
            ) : undefined
          }
          sidecarPlaceholder={
            session
              ? `מה נעשה יחד? כתוב ל${identity.name}…`
              : "תאר תיקון או בקשה למסך הזה…"
          }
        />
      </div>
      <span className="sr-only" aria-live="polite">
        {faceState}
      </span>
    </div>
  );
}
