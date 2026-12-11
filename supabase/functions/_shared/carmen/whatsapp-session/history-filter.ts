// Detect meta-instruction style messages (long lists of "תעני..." rules) that
// shouldn't be replayed back to the model as a user turn — otherwise the model
// "answers" the instructions instead of the real question.
export function looksLikeMetaInstruction(content: string): boolean {
  const c = (content || "").trim();
  if (!c) {
    return false;
  }
  if (c.length > 300 && /(תעני|תשתמשי|חשוב לתת|הנחיות|הוראות)/.test(c)) {
    return true;
  }
  const lines = c
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (
    lines.length >= 3 &&
    /^(תעני|תשתמשי|תזכרי|אל ת|תמיד|חשוב|כללים)/.test(lines[0])
  ) {
    return true;
  }
  return false;
}

// Strip instruction-like content from an assistant reply so we never echo
// "ההנחיות נשמרו / הבנתי את ההוראות" back to the chat.
export function looksLikeInstructionReport(content: string): boolean {
  const c = (content || "").trim();
  if (!c) {
    return false;
  }
  return /(ההנחיות|ההוראות|הבנתי את ההנחיות|אפעל לפי ההנחיות|שמרתי הנחיה|הנחיותיך נשמרו|נכנסו לכספת|לכספת שלי|לא משחררת מידע|השומרת הכי|הסלקטורית הכי|מוכנה לפקודת|אני כאן לכל משימה|אני כאן ומחכה לפקודות|דרוכה ומוכנה|בסבלנות של נזירה|בלי דליפות מידע|רשמתי לפניי את עניין)/.test(
    c,
  );
}
