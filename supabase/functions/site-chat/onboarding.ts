import {
  createOnboardingLink,
  type OnboardingKnown,
  onboardingPageUrl,
} from "../_shared/onboarding/link.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { ChatMessage } from "./llm.ts";

/** What the chat shows under Lilo's reply once the visitor's details are saved. */
export const ONBOARDING_OFFER =
  "רוצה כבר עכשיו להתחיל אונבורדינג? כמה שאלות על העסק, כדי שהצוות יגיע לשיחה מוכן.";

/** An Israeli phone number in a message, as typed: 05..., 03-..., +972 ... */
const PHONE_IN_TEXT = /(?<!\d)(?:\+?972|0)(?:[\s-]?\d){8,9}(?!\d)/g;

/**
 * What the visitor wrote in the chat, oldest first, without Lilo's own words and without phone
 * numbers: the lead's card holds the phone, and the onboarding has no use for it.
 */
export function visitorWords(history: Array<ChatMessage>): string {
  return history
    .filter((message) => message.role === "visitor")
    .map((message) =>
      message.content.replace(PHONE_IN_TEXT, "").replace(/\s+/g, " ").trim(),
    )
    .filter(Boolean)
    .join(" | ");
}

/**
 * The onboarding offer for a lead the chat just created: a personal link to the separate
 * onboarding chat, which knows nothing about AIOS and only asks the org's questions. The lead id
 * comes from the intake, never from the visitor; `known` is what the visitor told in this chat, so
 * the onboarding does not ask it again. Nothing is offered when the org has no question set or the
 * link fails; the lead is already saved either way.
 */
export async function offerOnboarding(
  db: DbClient,
  tenantId: string,
  leadId: string,
  known: OnboardingKnown = {},
): Promise<{ onboarding_url?: string; onboarding_offer?: string }> {
  try {
    const token = await createOnboardingLink(
      db,
      tenantId,
      { kind: "lead", id: leadId },
      null,
      known,
    );
    return token
      ? {
          onboarding_url: onboardingPageUrl(token),
          onboarding_offer: ONBOARDING_OFFER,
        }
      : {};
  } catch (error) {
    console.error(
      "site-chat onboarding link failed:",
      error instanceof Error ? error.message : String(error),
    );
    return {};
  }
}
