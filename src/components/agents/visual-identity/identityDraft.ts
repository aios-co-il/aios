import {
  readAgentIdentity,
  type AgentIdentity,
} from "../../../../supabase/functions/_shared/carmen/agent-identity.ts";

export type IdentityAgent = {
  id: string;
  tenant_id: string;
  name: string;
  metadata?: unknown;
};

/** The editor's starting draft: the saved identity, named after the agent. */
export function draftFromAgent(metadata: unknown, name: string): AgentIdentity {
  return {
    ...readAgentIdentity(metadata),
    displayName: readAgentIdentity(metadata).displayName || name,
  };
}

/** PNG, JPG or WebP of at most 5 MB. */
export function isAllowedAvatarFile(file: File) {
  return (
    /^image\/(png|jpeg|webp)$/.test(file.type) && file.size <= 5 * 1024 * 1024
  );
}

export function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * The agent's metadata with the draft as its visual identity; an uploaded
 * avatar (avatarPath) is read through storage, so its preview URL is dropped.
 */
export function metadataWithIdentity(
  metadata: unknown,
  draft: AgentIdentity & { displayName: string },
) {
  const base =
    metadata && typeof metadata === "object" && !Array.isArray(metadata)
      ? metadata
      : {};
  return {
    ...base,
    visual_identity: {
      ...draft,
      avatarUrl: draft.avatarPath ? null : draft.avatarUrl || null,
      displayName: draft.displayName.trim(),
    },
  };
}
