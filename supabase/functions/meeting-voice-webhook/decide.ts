// What the meeting bot does with one finished utterance: stay quiet, mute or unmute
// itself, or answer. Pure, so the rules are tested without Recall or a model.

export type VoiceAction = "ignore" | "mute" | "unmute" | "reply";

export interface VoiceState {
  muted: boolean;
  /** The bot's name as spoken in the meeting (the org's character). */
  assistantName: string;
  /** Replies already spoken in this session. */
  replyCount: number;
  maxReplies: number;
  /** Seconds since the last reply, or null when none yet. */
  secondsSinceReply: number | null;
}

const MIN_GAP_SECONDS = 4;
/** After a reply, a follow-up from the room within this many seconds needs no name. */
const FOLLOW_UP_SECONDS = 15;

const MUTE_PHRASES = [
  "תשתקי",
  "שתקי",
  "תהיי בשקט",
  "אל תדברי",
  "לא לדבר",
  "תפסיקי לדבר",
  "תפסיקי",
  "סיימנו",
];
const UNMUTE_PHRASES = [
  "תדברי",
  "אפשר לדבר",
  "חזרי לדבר",
  "תחזרי לדבר",
  "דברי",
];

function normalize(text: string): string {
  return text
    .replace(/[\u0591-\u05C7]/g, "")
    .replace(/[.,!?;:"'״׳]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Whether the utterance names the bot (by its current name). */
export function addressesBot(text: string, assistantName: string): boolean {
  const name = normalize(assistantName);
  return name.length > 0 && normalize(text).includes(name);
}

/** The action for one utterance. Muting works for anyone in the room; speaking only when addressed. */
export function decideVoiceAction(
  text: string,
  state: VoiceState,
): VoiceAction {
  const clean = normalize(text);
  if (clean.length < 2) {
    return "ignore";
  }
  const named = addressesBot(clean, state.assistantName);
  const command = (phrases: Array<string>) =>
    phrases.some((phrase) => clean.includes(phrase));
  if (named && command(MUTE_PHRASES)) {
    return "mute";
  }
  if (state.muted) {
    return named && command(UNMUTE_PHRASES) ? "unmute" : "ignore";
  }
  if (state.replyCount >= state.maxReplies) {
    return "ignore";
  }
  if (
    state.secondsSinceReply !== null &&
    state.secondsSinceReply < MIN_GAP_SECONDS
  ) {
    return "ignore";
  }
  const followUp =
    state.secondsSinceReply !== null &&
    state.secondsSinceReply < FOLLOW_UP_SECONDS &&
    clean.split(" ").length >= 3;
  return named || followUp ? "reply" : "ignore";
}
