import type { LLMTarget } from "../llm/contracts.ts";
import type { RunMessage, ExecutedToolResult } from "./contracts.ts";

export interface ProviderChainState {
  llmChain: Array<LLMTarget>;
  activeIdx: number;
  extendChain(): Promise<boolean>;
  /** An earlier link was only over its rate limit: it is a working connection. */
  rateLimited?: boolean;
  /** A link failed for another reason than a dead key, so a working connection exists. */
  workingKey?: boolean;
}

export interface ModelToolExecution {
  toolName: string;
  toolArgs: Record<string, unknown>;
  result: ExecutedToolResult;
}

export interface RoundToolState {
  toolResults: Array<RunMessage>;
  pulseDigestShortcut: string | null;
  sayToUser: Array<string>;
  budgetSay: string | null;
}
