/**
 * The assistant's display name, from one source (AIO-592).
 *
 * Org surfaces (the main WhatsApp line, the phone line, the AI's self-introduction) use the org's
 * name: the display name the owner sets on the Carmen agent, else the agent's own name, else the
 * org's default (`orgDefaultAssistantName`: "לילו" for Marketing Captain, otherwise
 * `DEFAULT_ASSISTANT_NAME`, which is `ASSISTANT_DEFAULT_NAME` env or "כרמן"). A Carmen variant in either
 * field counts as unset, because the profile saves the agent's name as its display name by
 * default. Personal surfaces (a user's own line, a meeting a user sends the bot to, Command
 * Center) use the user's custom display name or picked character, falling back to the org's name.
 *
 * Pure (it imports only pure sibling modules), so the frontend imports it too.
 */

import { readAgentIdentity } from "./agent-identity.ts";
import { isCarmenName } from "./brain-access.ts";
import type { CarmenAgentRef } from "./carmen-agent.ts";

/** Hardcoded global fallback when `ASSISTANT_DEFAULT_NAME` is not configured. */
export const FALLBACK_ASSISTANT_NAME = "כרמן";

/** Marketing Captain's organization (tenant) id. */
export const MARKETING_CAPTAIN_TENANT_ID =
  "2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019";

/** Orgs whose default assistant name differs from the global one, by tenant id. */
const ORG_DEFAULT_ASSISTANT_NAMES: Readonly<Record<string, string>> = {
  [MARKETING_CAPTAIN_TENANT_ID]: "לילו",
};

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

/** The global default, used only when the org set no custom name and has no default of its own. */
export const DEFAULT_ASSISTANT_NAME = defaultAssistantName(
  readEnvDefaultAssistantName(),
);

/** The default name for one org's assistant: its own default, else `DEFAULT_ASSISTANT_NAME`. */
export function orgDefaultAssistantName(tenantId?: string | null): string {
  return (
    (tenantId && ORG_DEFAULT_ASSISTANT_NAMES[tenantId]) ||
    DEFAULT_ASSISTANT_NAME
  );
}

/**
 * The org's name for its assistant, from its Carmen agent row. `tenantId` picks the org's default
 * when the row has none (it defaults to the row's own `tenant_id`).
 */
export function orgAssistantName(
  agent: CarmenAgentRef | null,
  tenantId: string | null | undefined = agent?.tenant_id,
): string {
  const displayName = readAgentIdentity(agent?.metadata).displayName?.trim();
  if (displayName && !isCarmenName(displayName)) {
    return displayName;
  }
  const name = agent?.name?.trim();
  if (!name) {
    return orgDefaultAssistantName(tenantId);
  }
  if (!isCarmenName(name)) {
    return name;
  }
  // An agent still named Carmen keeps "כרמן", except in an org with its own default (Marketing Captain).
  return (
    (tenantId && ORG_DEFAULT_ASSISTANT_NAMES[tenantId]) || CARMEN_ASSISTANT_NAME
  );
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
