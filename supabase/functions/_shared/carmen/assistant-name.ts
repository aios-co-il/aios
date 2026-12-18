/**
 * The assistant's display name, from one source (AIO-592).
 *
 * Org surfaces (the main WhatsApp line, the phone line, the AI's self-introduction) use the org's
 * name: the display name the owner sets on the Carmen agent, else the agent's own name, else
 * `DEFAULT_ASSISTANT_NAME` (`ASSISTANT_DEFAULT_NAME` env or "לילו"). A Carmen display name does
 * not override the agent's name, because the profile saves the agent's name as its display name
 * by default; an agent still named Carmen keeps "כרמן", so each org keeps the name it has (an
 * org that renamed its agent to לילו shows לילו, an org whose agent is כרמן stays כרמן). Personal surfaces (a user's own line, a meeting a user sends the bot to, Command
 * Center) use the user's custom display name or picked character, falling back to the org's name.
 *
 * Pure (it imports only pure sibling modules), so the frontend imports it too.
 */

import { readAgentIdentity } from "./agent-identity.ts";
import { isCarmenName } from "./brain-access.ts";
import type { CarmenAgentRef } from "./carmen-agent.ts";

/** Hardcoded fallback when `ASSISTANT_DEFAULT_NAME` is not configured. */
export const FALLBACK_ASSISTANT_NAME = "לילו";

/** Resolves the default assistant name from an optional env/config value. */
export function defaultAssistantName(envValue?: string | null): string {
  return envValue?.trim() || FALLBACK_ASSISTANT_NAME;
}

/** Reads `ASSISTANT_DEFAULT_NAME` across Deno, Vite, and Node runtimes. */
function readEnvDefaultAssistantName(): string | undefined {
  const globalObj = globalThis as {
    Deno?: { env?: { get?: (key: string) => string | undefined } };
    process?: { env?: Record<string, string | undefined> };
  };
  const fromDeno = globalObj.Deno?.env?.get?.("ASSISTANT_DEFAULT_NAME")?.trim();
  if (fromDeno) {
    return fromDeno;
  }

  const metaEnv = (import.meta as { env?: Record<string, string | undefined> })
    .env;
  const fromMeta = (
    metaEnv?.VITE_ASSISTANT_DEFAULT_NAME ?? metaEnv?.ASSISTANT_DEFAULT_NAME
  )?.trim();
  if (fromMeta) {
    return fromMeta;
  }

  const fromNode = (
    globalObj.process?.env?.ASSISTANT_DEFAULT_NAME ??
    globalObj.process?.env?.VITE_ASSISTANT_DEFAULT_NAME
  )?.trim();
  return fromNode || undefined;
}

/** The name of an org whose Carmen agent still carries a Carmen name. */
export const CARMEN_ASSISTANT_NAME = "כרמן";

/** The product default, used only when the org's agent has no name at all. */
export const DEFAULT_ASSISTANT_NAME = defaultAssistantName(
  readEnvDefaultAssistantName(),
);

/** The org's name for its assistant, from its Carmen agent row. */
export function orgAssistantName(agent: CarmenAgentRef | null): string {
  const displayName = readAgentIdentity(agent?.metadata).displayName?.trim();
  if (displayName && !isCarmenName(displayName)) {
    return displayName;
  }
  const name = agent?.name?.trim();
  if (!name) {
    return DEFAULT_ASSISTANT_NAME;
  }
  return isCarmenName(name) ? CARMEN_ASSISTANT_NAME : name;
}

/**
 * The name a personal surface shows: the user's custom display name, else
 * their picked character's name, else the org's name.
 */
export function personalAssistantName(
  personaName: string | null | undefined,
  orgName: string,
  customDisplayName?: string | null,
): string {
  return customDisplayName?.trim() || personaName?.trim() || orgName;
}
