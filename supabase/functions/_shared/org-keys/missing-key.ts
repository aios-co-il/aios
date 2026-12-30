/** An org that runs on its own keys has none for this provider; the message is shown as it is. */
export class OrgKeyMissingError extends Error {
  readonly code = "org_key_missing";

  constructor(provider: "OpenAI" | "ElevenLabs") {
    super(
      `הארגון עובד על המפתחות שלו, וחסר בו מפתח ${provider}. מוסיפים אותו בהגדרות מודלי ה-AI.`,
    );
  }
}
