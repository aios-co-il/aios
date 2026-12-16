import { useMemo } from "react";
import { useCarmenAvatarStyle } from "@/hooks/useCarmenAvatarStyle";
import { useCarmenIdentity } from "@/hooks/useCarmenIdentity";
import { useCarmenPersonas } from "@/components/carmen/personas/useCarmenPersonas";
import { personalAssistantName } from "../../supabase/functions/_shared/carmen/assistant-name.ts";
import {
  orgStylePersonaKey,
  type BuiltinPersonaKey,
} from "../../supabase/functions/_shared/carmen/personas.ts";
import { meetingBotName } from "../../supabase/functions/_shared/meeting-bot/bot-name.ts";

/**
 * The org-level name and portrait for the meeting bot dialog and recordings page, aligned with
 * `loadMeetingBotAssistantName` on the edge.
 */
export function useMeetingBotIdentity() {
  const { orgName, identityPortrait, identityCustom } = useCarmenIdentity();
  const { orgStyle } = useCarmenAvatarStyle();
  const { list } = useCarmenPersonas();

  const assistantName = useMemo(() => {
    const orgKey = orgStylePersonaKey(orgStyle);
    const orgCharacterName = orgKey
      ? orgBuiltinDisplayName(list.data, orgKey)
      : undefined;
    return personalAssistantName(orgCharacterName, orgName);
  }, [list.data, orgName, orgStyle]);

  return {
    assistantName,
    botName: meetingBotName(assistantName),
    portrait: identityPortrait,
    portraitCustom: identityCustom,
  };
}

/** The org's edit of a built-in character's display name, when the style maps to one. */
function orgBuiltinDisplayName(
  personas: ReturnType<typeof useCarmenPersonas>["list"]["data"],
  builtinKey: BuiltinPersonaKey,
): string | undefined {
  const card = personas?.find((persona) => persona.builtinKey === builtinKey);
  return card?.orgDisplayName?.trim() || undefined;
}
