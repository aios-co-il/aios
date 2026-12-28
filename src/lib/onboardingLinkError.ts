import { edgeFunctionErrorMessage } from "@/lib/edgeFunctionInvoke";

const GENERIC = "לא הצלחנו ליצור קישור אונבורדינג";
const NO_QUESTION_SET =
  "בארגון הזה עדיין אין שאלון אונבורדינג, ולכן אי אפשר ליצור קישור. צריך להגדיר שאלון קודם.";

/**
 * The toast text for a failed onboarding-link call. An org without a question set
 * gets 409 no_question_set; say so plainly instead of a generic failure (QA, 24.12).
 */
export async function onboardingLinkErrorText(error: unknown): Promise<string> {
  const reason = await edgeFunctionErrorMessage(error, GENERIC);
  return reason === "no_question_set" ? NO_QUESTION_SET : GENERIC;
}
