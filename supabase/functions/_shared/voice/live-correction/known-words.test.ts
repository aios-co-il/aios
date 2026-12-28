import { assert, assertEquals } from "jsr:@std/assert@1";
import { keepsKnownWords, knownWords } from "./known-words.ts";

Deno.test(
  "knownWords: the assistants and the fixed terms, then the org's",
  () => {
    const words = knownWords(["וילאסון", " לילו ", ""]);
    for (const word of ["לילו", "זומי", "כרמן", "וואטסאפ", "AIOS"]) {
      assertEquals(words.filter((known) => known === word).length, 1, word);
    }
    assertEquals(words.at(-1), "וילאסון");
  },
);

Deno.test("keepsKnownWords drops a correction that breaks a known word", () => {
  const broken = [
    ["מעולה זומי, תודה", "מעולה זום, תודה"],
    ["כן, לילו, תודה", "כן, לילאן, תודה"],
    ["תשלחי ללקוח בוואטסאפ", "תשלחי ללקוח בוואטספ"],
    ["לילו, תגידי ללילו", "לילו, תגידי ללילאן"],
    ["הדוח של C++ מוכן", "הדוח של C מוכן"],
  ];
  for (const [written, corrected] of broken) {
    const words = knownWords(["C++"]);
    assert(!keepsKnownWords(written, corrected, words), corrected);
  }
});

Deno.test("keepsKnownWords lets a correction fix the rest", () => {
  const fixed = [
    ["היי קרמן", "היי כרמן"],
    ["זומי, יש לך נה-נעלי הרים", "זומי, יש לך נעלי הרים"],
    ["תגיד לילו שהדוח מוכן", "תגיד ללילו שהדוח מוכן"],
    ["מה עם aios היום", "מה עם AIOS היום"],
    ["קבענו בזומים שונים", "קבענו בימים שונים"],
  ];
  for (const [written, corrected] of fixed) {
    assert(keepsKnownWords(written, corrected, knownWords()), corrected);
  }
});
