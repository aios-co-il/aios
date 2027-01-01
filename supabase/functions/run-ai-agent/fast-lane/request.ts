import type { ChatTurn, FastTarget } from "./answer.ts";
import type { Surface } from "../surface.ts";
import type { KeptKind } from "./kept-kinds.ts";
import type { FastLaneCaller } from "./scope.ts";
import type { PersonaSource } from "../../_shared/carmen/persona-runtime.ts";

/** A chat turn the fast lane may answer, with what it needs to save the reply. */
export type FastLaneRequest = {
  tenantId: string;
  userId: string | null;
  personaSource: PersonaSource | null;
  callerName: string | null;
  agentId: string;
  agentName: string;
  /** The AIOS chat's conversation; WhatsApp keeps its own history. */
  conversationId: string | null;
  history: Array<ChatTurn>;
  message: string;
  /** What the phone already did for this message (phoneDoneNote); "" when nothing. */
  phoneDone: string;
  /** The key the web chat saves the answer under; null for other callers. */
  replyKey: string | null;
  surface: Surface;
  caller: FastLaneCaller;
  /** The owner whose projects' shared memory the turn may read; null on any other turn. */
  sharedMemoryUserId: string | null;
  /** A Claude gets the message on a hand-over, and its own line is the only one then. */
  beforeClaude?: boolean;
  /** The requests Carmen's own brain keeps (kept-kinds.ts); `onKept` hears which one it was. */
  keep?: { kinds: Array<KeptKind>; onKept: (kind: KeptKind) => void };
  /** The org's OpenRouter brain, tried before Gemini (run.input.internalTail). */
  openRouter?: () => Promise<Array<FastTarget & { label: string }>>;
};
