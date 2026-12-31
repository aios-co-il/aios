// The org's onboarding questions (onboarding_question_sets.config), read and checked. The JSON is
// edited by people, so anything malformed is dropped here instead of reaching the prompt.

/** One question: a stable key for its answer, the section it belongs to, its text and a hint. */
export interface OnboardingQuestion {
  key: string;
  section: string;
  text: string;
  hint: string;
}

/** The questions, how the bot should sound while asking them, and what else it may tell. */
export interface QuestionSet {
  intro: string;
  tone: string;
  /** The org's own public facts the bot may give, beside AIOS_PUBLIC_FACTS; may be empty. */
  knowledge: string;
  questions: Array<OnboardingQuestion>;
  closing: OnboardingClosing;
}

/** What the page shows once the chat is done: a thank-you, the home page and a person to call. */
export interface OnboardingClosing {
  text: string;
  homeUrl: string;
  /** A human contact's phone, digits with an optional leading +; empty when the org set none. */
  phone: string;
}

const DEFAULT_CLOSING_TEXT =
  "תודה רבה! התשובות עברו לצוות השיווק, שיבנה לך בריף ותוכנית ויחזור אליך.";
const DEFAULT_HOME_URL = "https://aios.co.il";
const PHONE = /^\+?[0-9]{9,15}$/;

const KEY = /^[a-z0-9_]{1,40}$/;

/** The question set from its stored JSON; null when it has no usable question. */
export function parseQuestionSet(config: unknown): QuestionSet | null {
  const value = (config ?? {}) as Record<string, unknown>;
  const list = Array.isArray(value.questions) ? value.questions : [];
  const seen = new Set<string>();
  const questions: Array<OnboardingQuestion> = [];
  for (const item of list) {
    const q = (item ?? {}) as Record<string, unknown>;
    const key = text(q.key, 40);
    const body = text(q.text, 400);
    if (!KEY.test(key) || !body || seen.has(key)) {
      continue;
    }
    seen.add(key);
    questions.push({
      key,
      section: text(q.section, 60),
      text: body,
      hint: text(q.hint, 600),
    });
  }
  if (questions.length === 0) {
    return null;
  }
  return {
    intro: text(value.intro, 600),
    tone: text(value.tone, 2000),
    knowledge: text(value.knowledge, 4000),
    questions,
    closing: parseClosing(value.closing),
  };
}

/** The closing screen from the set's JSON: only an https home page and a plain phone pass. */
function parseClosing(config: unknown): OnboardingClosing {
  const value = (config ?? {}) as Record<string, unknown>;
  const homeUrl = text(value.home_url, 300);
  const phone = text(value.phone, 20).replace(/[\s-]/g, "");
  return {
    text: text(value.text, 600) || DEFAULT_CLOSING_TEXT,
    homeUrl: /^https:\/\/[^\s]+$/.test(homeUrl) ? homeUrl : DEFAULT_HOME_URL,
    phone: PHONE.test(phone) ? phone : "",
  };
}

/** The keys of the questions still without an answer, in the set's order. */
export function openQuestionKeys(
  set: QuestionSet,
  answers: Record<string, string>,
): Array<string> {
  return set.questions.filter((q) => !answers[q.key]?.trim()).map((q) => q.key);
}

/** A trimmed string cut to `max` characters, or empty. */
function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
