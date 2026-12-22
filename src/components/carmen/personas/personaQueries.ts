import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { mergePersonas, saveTarget } from "./carmenPersonas";
import { requestPersonaSkins } from "./personaPictures";
import type { SaveInput } from "./useCarmenPersonas";

/** The org's characters as the user sees them (RLS hides colleagues' own). */
export async function loadPersonas(tenantId: string, userId: string) {
  const { data, error } = await supabase
    .from("carmen_personas")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("created_at");
  if (error) {
    throw error;
  }
  return mergePersonas(data, userId);
}

/** The user's picked character key, or null when they have not picked one. */
export async function loadChoice(tenantId: string, userId: string) {
  const { data, error } = await supabase
    .from("carmen_persona_choices")
    .select("persona_key")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data?.persona_key ?? null;
}

/** One cache entry per org and user for the personal display name override. */
export function customNameQueryKey(
  tenantId: string | null | undefined,
  userId: string | null | undefined,
) {
  return ["carmen-personas", tenantId, "custom-name", userId];
}

/** The user's custom personal display name override, or null when unset. */
export async function loadCustomDisplayName(tenantId: string, userId: string) {
  const { data, error } = await supabase
    .from("carmen_persona_choices")
    .select("custom_display_name")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data?.custom_display_name ?? null;
}

/**
 * Records the user's pick and clears their personal name, so a name saved for
 * one character never renames the next one; RLS lets a user write only their own row.
 */
export async function saveChoice(tenantId: string | null, key: string) {
  if (!tenantId) {
    throw new Error("No organization selected");
  }
  const { error } = await supabase.from("carmen_persona_choices").upsert(
    { tenant_id: tenantId, persona_key: key, custom_display_name: null },
    {
      onConflict: "tenant_id,user_id",
    },
  );
  if (error) {
    throw error;
  }
}

/** Saves the user's personal custom display name without affecting other users or the org. */
export async function saveCustomDisplayName(
  tenantId: string | null,
  customDisplayName: string | null,
  fallbackPersonaKey = "carmen",
) {
  if (!tenantId) {
    throw new Error("No organization selected");
  }
  const trimmed = customDisplayName?.trim() || null;
  const { error } = await supabase.from("carmen_persona_choices").upsert(
    {
      tenant_id: tenantId,
      persona_key: fallbackPersonaKey,
      custom_display_name: trimmed,
    },
    {
      onConflict: "tenant_id,user_id",
    },
  );
  if (error) {
    throw error;
  }
}

/**
 * Saves a character: the user's own row is updated, anything else becomes their
 * own version, and only an owner or super admin saves for the org (RLS checks it).
 */
export async function savePersona(
  tenantId: string | null,
  userId: string | null,
  { persona, draft, forOrg }: SaveInput,
) {
  if (!tenantId || !userId) {
    throw new Error("No organization selected");
  }
  // The editor leaves the picture out unless the user picked a new one.
  const newPicture = draft.imagePath !== undefined;
  const fields = {
    display_name: draft.displayName.trim(),
    call_words: draft.callWords,
    intro_line: draft.introLine.trim() || null,
    look: draft.look,
    mood: draft.mood,
    personality: draft.personality.trim() || null,
    soul: draft.soul.trim() || null,
    writing_style: draft.writingStyle || null,
    // A new picture drops the old one's skins; its own arrive from carmen-persona-image.
    ...(newPicture ? { image_path: draft.imagePath, skin_paths: {} } : {}),
  };
  const target = saveTarget(persona, forOrg, userId);
  const { data, error } =
    target.kind === "update"
      ? await supabase
          .from("carmen_personas")
          .update(fields)
          .eq("id", target.rowId)
          .select("id")
          .single()
      : await supabase
          .from("carmen_personas")
          .insert({
            ...fields,
            tenant_id: tenantId,
            builtin_key: target.builtinKey,
            owner_user_id: target.ownerUserId,
          })
          .select("id")
          .single();
  if (error) {
    throw error;
  }
  // A new picture gets its role skins in its style; the save stands if that fails.
  if (newPicture && draft.imagePath) {
    await requestPersonaSkins(tenantId, data.id).catch((skinError: Error) => {
      console.error("[savePersona] skins request failed", skinError);
      toast.error(skinError.message);
    });
  }
}

/** Removes a stored row: a created character, or an edit of a built-in (it falls back a level). */
export async function deletePersona(rowId: string) {
  const { error } = await supabase
    .from("carmen_personas")
    .delete()
    .eq("id", rowId);
  if (error) {
    throw error;
  }
}
