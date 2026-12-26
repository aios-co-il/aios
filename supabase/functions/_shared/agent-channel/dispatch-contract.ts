export const channelProviders = [
  "cursor",
  "grok",
  "codex",
  "claude",
  "chatgpt",
  "internal",
  "parliament",
  "model",
] as const;

export const conversationStatuses = [
  "idle",
  "streaming",
  "waiting_external",
  "debating",
  "error",
] as const;

export type ChannelProvider = (typeof channelProviders)[number];

export type ConversationStatus = (typeof conversationStatuses)[number];

export type AdapterCapabilities = {
  streaming_reply: boolean;
  async_reply: boolean;
  persistent_thread: boolean;
  attachments: boolean;
  tool_calls: boolean;
  callback_required: boolean;
  supports_cancel: boolean;
};

export type SendResult = {
  ok: true;
  kind: ChannelProvider;
  conversation_id: string;
  session_id?: string;
  run_id?: string;
  status: ConversationStatus;
  stream: boolean;
  accepted_message: string;
  external_url?: string | null;
  capabilities: AdapterCapabilities;
  /** Sync Codex OpenAI API path — answer already persisted server-side. */
  inline_reply?: string;
  /** Who answered, when it is not `kind` (model brains answer as their route slug). */
  speaker?: string;
  /** Stream run-ai-agent with this brain_slug: the brain runs Carmen's loop. */
  run_brain?: string;
};

/** An existing receipt is unreadable, so no replacement run may be dispatched. */
export class StoredDispatchError extends Error {
  static readonly code = "stored_dispatch_unreadable";

  constructor() {
    super("Unable to replay stored dispatch result");
  }
}
