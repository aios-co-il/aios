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
import {
  meetingBotAssistantLabel,
  meetingBotName,
  RECALL_BOT_NAME_MAX_LENGTH,
} from "../../supabase/functions/_shared/meeting-bot/bot-name.ts";

/** Same bot name as the edge when `Intl.Segmenter` is unavailable in the browser. */
export function meetingBotNameForUi(assistantName: string): string {
  try {
    return meetingBotName(assistantName);
  } catch {
    const label = meetingBotAssistantLabel(assistantName);
    const suffix = " · מתמלל ומסכם";
    const maxAssistant = Math.max(
      0,
      RECALL_BOT_NAME_MAX_LENGTH - suffix.length,
    );
    const trimmed = [...label].slice(0, maxAssistant).join("");
    return `${trimmed}${suffix}`;
  }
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
