// What the sender sees: the accepted message per provider, the streamed
// result of Carmen's own brain, and who a callback speaks as.

import type { ChannelProvider, SendResult } from "../types.ts";
import { capabilitiesForProvider, statusForKind } from "./providers.ts";

/** Carmen's own brain answers: the client streams the reply from run-ai-agent. */
export function internalStreamResult(conversationId: string): SendResult {
  return {
    ok: true,
    kind: "internal",
    conversation_id: conversationId,
    status: statusForKind("internal"),
    stream: true,
    accepted_message: acceptedMessageFor("internal"),
    capabilities: capabilitiesForProvider("internal"),
  };
}

/**
 * A picked chat-model brain (or "נתב חכם") runs as Carmen: the client streams
 * run-ai-agent with this slug, and the server picks the models from it.
 */
export function brainStreamResult(
  conversationId: string,
  routeSlug: string,
): SendResult {
  return { ...internalStreamResult(conversationId), run_brain: routeSlug };
}

export function acceptedMessageFor(
  kind: ChannelProvider,
  url?: string | null,
  opts?: { reused?: boolean },
): string {
  switch (kind) {
    case "internal":
      return "כרמן חושבת…";
    case "cursor":
      if (opts?.reused) {
        return url
          ? `נשלח לצ'אט Cursor שכבר פתוח. מעקב: ${url}`
          : "נשלח לצ'אט Cursor שכבר פתוח. מחכה לתשובה בשיחה הזו.";
      }
      return url
        ? `נשלח ל-Cursor Direct. מעקב: ${url}`
        : "נשלח ל-Cursor Direct. מחכה לתשובה בשיחה הזו.";
    case "grok":
      return url
        ? `נשלח ל-Grok Bot Direct. מעקב: ${url}`
        : "נשלח ל-Grok Bot Direct. מחכה לתשובה בשיחה הזו.";
    case "codex":
      return url
        ? `נשלח ל-Codex (ChatGPT Workspace). מעקב: ${url}`
        : "נשלח ל-Codex Direct (ChatGPT Workspace). מחכה לתשובה בשיחה הזו.";
    case "claude":
      if (opts?.reused) {
        return `נשלח לסשן Claude שכבר פתוח. מעקב: ${url}`;
      }
      return url
        ? `נשלח ל-Claude Direct. מעקב: ${url}`
        : "נשלח ל-Claude Direct. מחכה לתשובה בשיחה הזו.";
    case "chatgpt":
      return url
        ? `נשלח ל-ChatGPT Work Agent. מעקב: ${url}`
        : "נשלח ל-ChatGPT Work Agent. מחכה לתשובה בשיחה הזו.";
    case "parliament":
      return "שואלים את הצוות ⚡ מחכים לתשובות…";
    case "model":
      return "המודל ענה.";
  }
}

export function speakerForOrigin(origin: ChannelProvider): string {
  if (origin === "internal") {
    return "carmen";
  }
  return origin;
}

const CALLBACK_ORIGINS = new Set<ChannelProvider>([
  "cursor",
  "grok",
  "codex",
  "claude",
  "chatgpt",
  "internal",
  "parliament",
]);

/** Workspace agents often reply with origin chatgpt; the session provider is authoritative. */
export function resolveCallbackOrigin(
  stated: string | null | undefined,
  sessionProvider: string | null | undefined,
): ChannelProvider {
  const session =
    sessionProvider && CALLBACK_ORIGINS.has(sessionProvider as ChannelProvider)
      ? (sessionProvider as ChannelProvider)
      : null;
  const raw =
    stated && CALLBACK_ORIGINS.has(stated as ChannelProvider)
      ? (stated as ChannelProvider)
      : null;
  if (
    session &&
    raw &&
    raw !== session &&
    (raw === "chatgpt" || raw === "codex") &&
    (session === "chatgpt" || session === "codex")
  ) {
    return session;
  }
  return raw || session || "internal";
}
