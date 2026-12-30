import { useState, type Dispatch, type SetStateAction } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { cutOutCharacter } from "@/lib/characterPicture/cutOutCharacter";
import type { AgentIdentity } from "../../../../supabase/functions/_shared/carmen/agent-identity.ts";
import {
  isAllowedAvatarFile,
  metadataWithIdentity,
  readFileAsDataUrl,
  type IdentityAgent,
} from "./identityDraft";

/**
 * Make a profile image (upload or prompt) into the draft, and save the draft
 * to the agent; both act only inside the agent's own tenant.
 */
export function useIdentityActions(
  agent: IdentityAgent,
  draft: AgentIdentity,
  setDraft: Dispatch<SetStateAction<AgentIdentity>>,
) {
  const { tenantId } = useCurrentTenant();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);

  async function createImage(file?: File) {
    if (tenantId !== agent.tenant_id || (!file && !draft.prompt?.trim())) {
      return;
    }
    if (file && !isAllowedAvatarFile(file)) {
      toast.error("יש לבחור PNG, JPG או WebP עד 5MB");
      return;
    }
    setBusy(true);
    try {
      const imageData = file
        ? await readFileAsDataUrl(await cutOutCharacter(file))
        : undefined;
      const { data, error } = await supabase.functions.invoke(
        "agent-profile-avatar",
        {
          body: {
            tenantId,
            agentId: agent.id,
            prompt: draft.prompt,
            imageData,
          },
        },
      );
      if (error || data?.error || !data?.avatar_url) {
        throw new Error(data?.error || error?.message || "יצירת התמונה נכשלה");
      }
      setDraft((current) => ({
        ...current,
        avatarUrl: data.avatar_url,
        avatarPath: data.avatar_path,
      }));
      toast.success("התמונה מוכנה לתצוגה מקדימה. לחץ שמירה כדי להחיל");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "יצירת התמונה נכשלה",
      );
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    const displayName = draft.displayName;
    if (tenantId !== agent.tenant_id || !displayName?.trim()) {
      return;
    }
    setBusy(true);
    try {
      const { data: latest, error: readError } = await supabase
        .from("ai_agents")
        .select("metadata")
        .eq("id", agent.id)
        .eq("tenant_id", tenantId)
        .single();
      if (readError) {
        throw readError;
      }
      const { error } = await supabase
        .from("ai_agents")
        .update({
          metadata: metadataWithIdentity(latest.metadata, {
            ...draft,
            displayName,
          }),
        })
        .eq("id", agent.id)
        .eq("tenant_id", tenantId)
        .select("id")
        .single();
      if (error) {
        throw error;
      }
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["ai-agents", tenantId] }),
        qc.invalidateQueries({ queryKey: ["carmen-agent", tenantId] }),
      ]);
      toast.success("השם והתמונה נשמרו לארגון הזה");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "השמירה נכשלה");
    } finally {
      setBusy(false);
    }
  }

  return { busy, createImage, save };
}
