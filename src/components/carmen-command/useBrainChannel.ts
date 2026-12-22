import { StoredDispatchError } from "@functions/_shared/agent-channel/dispatch-contract.ts";
import { useCallback, useState } from "react";
import {
  channelHealthBanner,
  isInputLocked,
  sendPathForRoute,
  type ConversationChannelStatus,
} from "@/lib/agentChannelRouting";
import {
  postChannel,
  type ChannelSendArgs,
  type ChannelSendResult,
} from "./brainChannelApi";
import { getSessionSkin } from "@/lib/carmenSessionSkin";
import { useBrainPick } from "./choices/useBrainPick";
import { useBrainRoutes } from "./useBrainRoutes";
import { useParliamentActions } from "./useParliamentActions";

export type { ChannelSendResult } from "./brainChannelApi";

export function useBrainChannel(tenantId: string | null) {
  const {
    routes,
    selected,
    setSelected,
    selectedRef,
    noBrainAccess,
    routesReady,
    channelHealth,
  } = useBrainRoutes(tenantId);
  const [status, setStatus] = useState<ConversationChannelStatus>("idle");
  const [externalUrl, setExternalUrl] = useState<string | null>(null);

  const { selectRoute, pickRoute, storedPick } = useBrainPick({
    tenantId,
    selectedRef,
    setSelected,
    setStatus,
  });

  const send = useCallback(
    async (args: ChannelSendArgs): Promise<ChannelSendResult> => {
      if (!tenantId) {
        throw new Error("missing tenant");
      }
      const route = args.route || selectedRef.current;
      const res = await postChannel({
        action: "send",
        tenant_id: tenantId,
        content: args.content,
        conversation_id: args.conversationId,
        brain_route_id: route.id,
        brain_slug: route.slug,
        input_mode: args.inputMode,
        conversation_history: args.history,
        idempotency_key: args.idempotencyKey,
        context_metadata: args.contextMetadata ?? undefined,
        attachments: args.attachments?.length ? args.attachments : undefined,
        active_skin: getSessionSkin(tenantId) ?? undefined,
      });
      const json = res.json;

      if (!res.ok) {
        const error =
          json.code === StoredDispatchError.code
            ? new StoredDispatchError()
            : new Error(json.error || "שגיאה בשליחה לערוץ");

        if (
          canFallbackToBrain(error, sendPathForRoute(route)) &&
          (res.status === 404 || res.status === 500)
        ) {
          return {
            ok: true,
            kind: "internal",
            conversation_id: args.conversationId || "",
            status: "streaming",
            stream: true,
            accepted_message: "",
          };
        }

        throw error;
      }

      const result = json as ChannelSendResult;
      setStatus(result.status);
      setExternalUrl(result.external_url || null);
      return result;
    },
    [tenantId, selectedRef],
  );

  const persistAssistant = useCallback(
    async (
      conversationId: string,
      content: string,
      idempotencyKey: string,
      brainSlug?: string,
    ) => {
      if (!tenantId || !conversationId || !content) {
        return;
      }
      try {
        await postChannel({
          action: "persist_assistant",
          tenant_id: tenantId,
          conversation_id: conversationId,
          content,
          idempotency_key: idempotencyKey,
          // "נתב חכם" hands tool tasks to Carmen; her reply stays on its thread.
          brain_slug: brainSlug ?? selectedRef.current?.slug,
        });
        setStatus("idle");
      } catch {
        /* best-effort */
      }
    },
    [tenantId, selectedRef],
  );

  const { cancelParliament, parliamentAction } = useParliamentActions(
    tenantId,
    setStatus,
  );

  return {
    routes,
    selected,
    selectRoute,
    pickRoute,
    storedPick,
    noBrainAccess,
    routesReady,
    status,
    setStatus,
    externalUrl,
    setExternalUrl,
    locked:
      isInputLocked(status) && sendPathForRoute(selected) !== "internal_stream",
    send,
    persistAssistant,
    cancelParliament,
    parliamentAction,
    sendPath: sendPathForRoute(selected),
    channelHealth,
    healthBanner: channelHealthBanner(channelHealth),
  };
}

export type BrainChannel = ReturnType<typeof useBrainChannel>;

/** An unreadable stored receipt must never become a new internal-stream run. */
export function canFallbackToBrain(
  error: unknown,
  sendPath: ReturnType<typeof sendPathForRoute>,
): boolean {
  return (
    sendPath === "internal_stream" && !(error instanceof StoredDispatchError)
  );
}
