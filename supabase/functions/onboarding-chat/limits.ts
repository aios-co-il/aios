// Limits and model settings for the onboarding chat. Values only.

/** Longest visitor message, in characters. */
export const MAX_MESSAGE_CHARS = 2000;

/** Visitor messages per link: 16 questions with follow-ups and help fit well within this. */
export const MAX_TURNS = 120;

/** Messages of the conversation the model sees, newest last. Answers so far are given apart. */
export const HISTORY_MESSAGES = 30;

/** Every message of one conversation: MAX_TURNS visitor turns and the bot's replies. */
export const CONVERSATION_MESSAGES = 250;

export const ONBOARDING_MODEL = "gpt-5.4-mini";
export const MAX_REPLY_TOKENS = 2000;
export const MODEL_TIMEOUT_MS = 45_000;

/** USD per million input and output tokens of ONBOARDING_MODEL, for ai_usage_log. */
export const ONBOARDING_USD_PER_M: [number, number] = [0.75, 4.5];

/** Voice answers per link: each is paid, and the chat is public. */
export const MAX_TRANSCRIPTIONS = 40;

/** Largest recording accepted, in bytes: about three minutes of browser opus. */
export const MAX_AUDIO_BYTES = 3 * 1024 * 1024;
