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
}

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
