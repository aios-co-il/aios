const NUMBER_WORDS = new Set(
  `אפס אחד אחת שניים שתיים שני שתי שלוש שלושה שלושת ארבע ארבעה ארבעת חמש חמישה חמשת שש שישה ששת
  שבע שבעה שבעת שמונה שמונת תשע תשעה תשעת עשר עשרה עשרת עשרים שלושים ארבעים חמישים שישים שבעים
  שמונים תשעים מאה מאתיים מאות אלף אלפיים אלפים מיליון מיליארד חצי רבע אחוז אחוזים
  zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen
  sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety
  hundred thousand million billion half quarter percent`.split(/\s+/),
);

/** Every number in a text, in order, in digits or in words, as one comparable string. */
export function spokenNumbers(text: string): string {
  const tokens = text.toLowerCase().match(/\p{L}+|\p{N}+/gu) ?? [];
  return tokens.flatMap((token) => numberIn(token) ?? []).join(" ");
}

function numberIn(token: string): string | null {
  if (/^\p{N}+$/u.test(token) || NUMBER_WORDS.has(token)) {
    return token;
  }
  // "ומאה", "בשלוש": a number behind a one-letter prefix.
  const bare = token.replace(/^[ובלהמשכ]/, "");
  return NUMBER_WORDS.has(bare) ? bare : null;
}
