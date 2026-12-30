import { landingRepoFromEnv } from "../../_shared/workshop/landing/repo-env.ts";
import { executeWorkshopImage } from "./workshop-image.ts";
import type {} from "../../_shared/edge-runtime.d.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import type { ToolExecutor } from "./route.ts";
import { executeWorkshopTool } from "../../_shared/workshop-tools.ts";
import { assertCallerCanAccessClient } from "../../_shared/auth-helpers.ts";
import { imageProvidersFor } from "../../_shared/workshop/capabilities.ts";
import { connectedProviders } from "../../_shared/workshop/capabilities.ts";
import { fetchPublic } from "../../_shared/public-fetch.ts";
import { workshopVoiceSample } from "../../_shared/workshop/voice-sample.ts";
import { importWebImage } from "../../_shared/workshop/tools/web-image-import.ts";
import { sceneEngineFor } from "../../_shared/workshop/scene-engine-for.ts";
import { videoConnectionsFor } from "../../_shared/workshop/video-connections.ts";
import { connectedSceneEngines } from "../../_shared/workshop/engine-choice.ts";
import { orgKeySettings } from "../../_shared/org-keys/key-settings.ts";

/** Applies the existing workshop dependencies and recursive image fallback. */
export function executeWorkshopRoute(
  args: Record<string, unknown>,
  context: ToolExecutionContext,
  executeTool: ToolExecutor,
): unknown {
  const { supabase, tenantId, approval, actorUserId, callerScope, name } =
    context;

  return executeWorkshopTool(
    supabase,
    tenantId,
    name,
    args,
    (clientId) => assertCallerCanAccessClient(supabase, clientId, callerScope),
    actorUserId,
    {
      turnId: approval.turnId ?? null,
      userText: approval.userText ?? null,
      lastAssistant: approval.lastAssistant ?? null,
      markedArtifactId: approval.markedArtifactId ?? null,
      approvedOutOfBand: approval.outOfBand === true,
      viewClientId: approval.viewClientId ?? null,
      openItemId: approval.openItemId ?? null,
      imageEngines: async () => {
        const { source, settings } = await orgKeySettings(supabase, tenantId);

        return imageProvidersFor(
          connectedProviders(settings, {
            openai:
              source === "org" ? undefined : Deno.env.get("OPENAI_API_KEY"),
          }),
        );
      },
      generateImage: (...args) =>
        executeWorkshopImage(context, executeTool, ...args),
      envOpenAiKey: Deno.env.get("OPENAI_API_KEY") ?? undefined,
      background: (work) => {
        try {
          EdgeRuntime.waitUntil(work);
        } catch {
          void work;
        }
      },
      landingRepo: landingRepoFromEnv((name) => Deno.env.get(name)),
      fetchPublic: (url, options) => fetchPublic(url, options),
      voiceSample: (voiceId) =>
        workshopVoiceSample(supabase, tenantId, voiceId),
      importImage: (url, scope) =>
        importWebImage(supabase, fetchPublic, url, scope),
      defaultEngine: async () => {
        const { settings } = await orgKeySettings(supabase, tenantId);

        return sceneEngineFor(
          settings,
          fetch,
          await videoConnectionsFor(supabase, tenantId),
        );
      },
      sceneEngines: async () => {
        const { settings } = await orgKeySettings(supabase, tenantId);

        return connectedSceneEngines(
          settings,
          await videoConnectionsFor(supabase, tenantId),
          Deno.env.get("RENDER_WORKER_KLING") === "1",
        );
      },
      videoConnections: () => videoConnectionsFor(supabase, tenantId),
    },
  );
}
