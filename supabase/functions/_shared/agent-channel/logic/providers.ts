// Which providers are cloud-direct, workspace or parliament seats, what each
// can do and the conversation status it starts in.

import type {
  AdapterCapabilities,
  ChannelProvider,
  CloudDirectProvider,
  ConversationStatus,
  WorkspaceProvider,
} from "../types.ts";

export const CLOUD_DIRECT_PROVIDERS: Array<CloudDirectProvider> = [
  "codex",
  "cursor",
  "grok",
];

export function isCloudDirect(
  provider: string,
): provider is CloudDirectProvider {
  return provider === "cursor" || provider === "grok" || provider === "codex";
}

export function isWorkspaceProvider(
  provider: string,
): provider is WorkspaceProvider {
  return provider === "chatgpt" || provider === "codex";
}

export function isParliamentSeat(
  provider: string,
): provider is CloudDirectProvider | WorkspaceProvider {
  return isCloudDirect(provider) || isWorkspaceProvider(provider);
}

export function capabilitiesForProvider(
  provider: ChannelProvider,
): AdapterCapabilities {
  switch (provider) {
    case "internal":
      return {
        streaming_reply: true,
        async_reply: false,
        persistent_thread: true,
        attachments: true,
        tool_calls: true,
        callback_required: false,
        supports_cancel: true,
      };
    case "cursor":
    case "grok":
      return {
        streaming_reply: false,
        async_reply: true,
        persistent_thread: true,
        attachments: true,
        tool_calls: true,
        callback_required: true,
        supports_cancel: true,
      };
    case "codex":
    case "claude":
    case "chatgpt":
      return {
        streaming_reply: false,
        async_reply: true,
        persistent_thread: true,
        attachments: false,
        tool_calls: true,
        callback_required: true,
        supports_cancel: false,
      };
    case "parliament":
      return {
        streaming_reply: false,
        async_reply: true,
        persistent_thread: false,
        attachments: false,
        tool_calls: false,
        callback_required: true,
        supports_cancel: true,
      };
    case "model":
      return {
        streaming_reply: false,
        async_reply: false,
        persistent_thread: true,
        attachments: false,
        tool_calls: false,
        callback_required: false,
        supports_cancel: false,
      };
  }
}

export function statusForKind(kind: ChannelProvider): ConversationStatus {
  if (kind === "internal") {
    return "streaming";
  }
  if (kind === "parliament") {
    return "debating";
  }
  if (kind === "model") {
    return "idle";
  }
  return "waiting_external";
}
