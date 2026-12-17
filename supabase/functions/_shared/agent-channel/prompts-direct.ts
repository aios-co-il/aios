import type { ChannelAttachment, ChannelProvider } from "./types.ts";
import {
  parseScreenContext,
  SCREEN_CONTEXT_SOURCE,
  sidebarContextJson,
} from "../carmen/screen-context.ts";
import { attachmentBlock } from "./prompts-shared.ts";

/** The Command Center sidecar's screen context, as JSON the session can read; "" for anything else. */
function screenContextBlock(screenContext: unknown): string {
  const context = parseScreenContext(screenContext);

  if (context?.source !== SCREEN_CONTEXT_SOURCE.commandCenterSidebar) {
    return "";
  }
  return (
    `\n\nThe screen the user is looking at in AIOS:\n` +
    `${sidebarContextJson(context, SCREEN_CONTEXT_MAX)}\n`
  );
}

/** Enough for the path, ids and page title; the sidecar's context is small. */
const SCREEN_CONTEXT_MAX = 2000;

/**
 * The task as a direct brain reads it. `opening` replaces the default identity lines: Claude
 * Direct opens a new session with Carmen's identity and a follow-up with none, since the open
 * session already has it.
 */
export function wrapDirectPrompt(args: {
  origin: ChannelProvider;
  userText: string;
  history: Array<{ role: string; content: string }>;
  attachments?: Array<ChannelAttachment>;
  opening?: string;
  /** Command Center sidecar context, unvalidated from the browser. */
  screenContext?: unknown;
}): string {
  const hist = args.history
    .slice(-12)
    .map((m) => `${m.role}: ${String(m.content || "").slice(0, 1500)}`)
    .join("\n");
  const who =
    args.origin === "cursor"
      ? "Cursor Direct"
      : args.origin === "grok"
        ? "Grok Bot Direct"
        : args.origin === "codex"
          ? "Codex Direct (ChatGPT Workspace)"
          : args.origin === "claude"
            ? "Claude Direct"
            : args.origin === "chatgpt"
              ? "ChatGPT Work Agent"
              : args.origin;
  const opening =
    args.opening ??
    `[AIOS Command Center · ${who}]\n` +
      `You are the selected brain for this Carmen conversation. Answer David directly.\n` +
      `Reply in the user's language. Be concrete.\n\n`;
  return (
    opening +
    (hist ? `Recent thread:\n${hist}\n\n` : "") +
    `User:\n${args.userText}\n` +
    attachmentBlock(args.attachments) +
    screenContextBlock(args.screenContext)
  );
}
