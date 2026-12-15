/**
 * The film brief and the style bible written from the user's briefing answers, once every question
 * of that kind is answered (brief-answers.ts keeps the answers).
 */

import { answerFor, type BriefAnswers } from "./brief-answers.ts";
import { FILM_CHOICES, STYLE_CHOICES } from "./briefing-choices.ts";

/** The film brief written from the film answers, once every film question is answered. */
export function filmFromAnswers(answers: BriefAnswers): string | null {
  const lines = FILM_CHOICES.map((choice) => {
    const answer = answerFor(answers, choice.label);
    return answer ? `${choice.label}: ${answer}` : null;
  });
  return lines.every(Boolean) ? lines.join(". ") : null;
}

/**
 * A style bible written from the style answers, once every style question is answered, so a
 * fully answered brief needs no further question. Carmen's own bible, when she writes one, wins.
 */
export function styleFromAnswers(
  answers: BriefAnswers,
  kind: "video" | "static",
): string | null {
  const lines = STYLE_CHOICES[kind].map((choice) => {
    const answer = answerFor(answers, choice.label);
    return answer ? `${choice.label}: ${answer}` : null;
  });
  return lines.every(Boolean) ? lines.join(". ") : null;
}
