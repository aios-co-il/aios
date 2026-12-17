import { useMemo } from "react";
import { useCarmenAvatarStyle } from "@/hooks/useCarmenAvatarStyle";
import { useCarmenIdentity } from "@/hooks/useCarmenIdentity";
import type { CarmenPersona } from "@/components/carmen/personas/carmenPersonas";
import { useCarmenPersonas } from "@/components/carmen/personas/useCarmenPersonas";
import { personalAssistantName } from "../../supabase/functions/_shared/carmen/assistant-name.ts";
import {
  orgStylePersonaKey,
  type BuiltinPersonaKey,
} from "../../supabase/functions/_shared/carmen/personas.ts";
import { meetingBotName } from "../../supabase/functions/_shared/meeting-bot/bot-name.ts";

/** Bot join name; same helper as dispatch-meeting-bot (shared `meetingBotName`). */
export function meetingBotNameForUi(assistantName: string): string {
  return meetingBotName(assistantName);
}

/**
 * The org-level name and portrait for the meeting bot dialog and recordings page, aligned with
 * `loadMeetingBotAssistantName` on the edge.
 */
export function useMeetingBotIdentity() {
  const { orgName, identityPortrait, identityCustom } = useCarmenIdentity();
  const { orgStyle } = useCarmenAvatarStyle();
  const { personas } = useCarmenPersonas();

  const assistantName = useMemo(() => {
    const orgKey = orgStylePersonaKey(orgStyle);
    const orgCharacterName = orgKey
      ? orgBuiltinDisplayName(personas, orgKey)
      : undefined;
    return personalAssistantName(orgCharacterName, orgName);
  }, [personas, orgName, orgStyle]);

  return {
    assistantName,
    botName: meetingBotNameForUi(assistantName),
    portrait: identityPortrait,
    portraitCustom: identityCustom,
  };
}

/** The org's edit of a built-in character's display name, when the style maps to one. */
function orgBuiltinDisplayName(
  personas: Array<CarmenPersona>,
  builtinKey: BuiltinPersonaKey,
): string | undefined {
  const card = personas.find((persona) => persona.builtinKey === builtinKey);
  return card?.orgDisplayName?.trim() || undefined;
}
