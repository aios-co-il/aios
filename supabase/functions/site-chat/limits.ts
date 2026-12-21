// The limits that keep Lilo's public site chat cheap and hard to abuse. One place for all of them.

/** The marketing site (site_sites.key) whose org receives the chat's conversations and leads. */
export const SITE_KEY = "aios";

/** The longest visitor message accepted, in characters. */
export const MAX_MESSAGE_CHARS = 500;

/** Visitor messages per conversation. */
export const MAX_SESSION_TURNS = 20;

/** Visitor messages per IP in an hour, across conversations. */
export const MAX_IP_TURNS_HOUR = 40;

/** Visitor messages per org in a day: the ceiling on the chat's daily model spend. */
export const MAX_TENANT_TURNS_DAY = 1500;

/** Earlier messages sent to the model with each turn. */
export const HISTORY_MESSAGES = 24;

/** The model and the longest answer it may write (reasoning included). */
export const SITE_CHAT_MODEL = "gpt-5.4-mini";
export const MAX_REPLY_TOKENS = 1200;
export const MODEL_TIMEOUT_MS = 30_000;

/** SITE_CHAT_MODEL's price in USD per million tokens [in, out], for the ai_usage_log cost. */
export const SITE_CHAT_USD_PER_M: [number, number] = [0.75, 4.5];
