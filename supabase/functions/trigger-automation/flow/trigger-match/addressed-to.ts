// Whether a WhatsApp message speaks to a person: it tags their number, or
// calls them by name. A name inside another word (דוד in אשדוד), a lead's
// name and a sentence about the person do not count.
import {
  ABOUT_HIM,
  GREETINGS,
  LEAD_QUALIFIERS,
  LEAD_WORDS,
  NAMES_THIRD_PERSON,
  SHIN_GREETINGS,
  SPEAKS_ABOUT,
  SPEAKS_TO,
} from "./addressed-words.ts";
import { normalizePhone } from "./phone-whitelist.ts";

export interface AddressedPerson {
  names: Array<string>;
  phones: Array<string>;
}

interface Word {
  text: string;
  /** The punctuation, line break or emoji before the word, if any. */
  breakBefore: string;
  /** The same after the word. */
  breakAfter: string;
}

const DIRECTION_MARKS = /[\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g;
const WORD_OR_GAP = /[\p{L}\p{N}@]+(?:['"׳״’][\p{L}\p{N}]+)*|[^\p{L}\p{N}@]+/gu;
const LEAD_LABEL =
  /^[\s*]*(?:ליד חדש|(?:שם|שם מלא|טלפון|נייד|name|full name|phone)\s*[*]?\s*:)/imu;
const PHONE_ONLY_LINE = /^[ \t]*\+?\d[\d \t-]{7,}[ \t]*$/m;
/** A name further than this from its clause's start is rarely a call. */
const MAX_WORDS_BEFORE_NAME = 6;

/** Whether the message tags one of the phones or calls one of the names. */
export function isAddressedTo(text: string, person: AddressedPerson): boolean {
  const clean = text.replace(DIRECTION_MARKS, "");
  if (tagsPhone(clean, person.phones)) {
    return true;
  }
  if (LEAD_LABEL.test(clean) || PHONE_ONLY_LINE.test(clean)) {
    return false;
  }
  return callsName(clean, person.names);
}

function tagsPhone(text: string, phones: Array<string>): boolean {
  const wanted = new Set(phones.map(normalizePhone).filter(Boolean));
  const tags = text.match(/@\+?\d{9,}/g) ?? [];
  return tags.some((tag) => wanted.has(normalizePhone(tag)));
}

function readWords(text: string): Array<Word> {
  const words: Array<Word> = [];
  let gap = "";
  for (const part of text.match(WORD_OR_GAP) ?? []) {
    if (!/[\p{L}\p{N}@]/u.test(part)) {
      // Spaces and a slash ("דוד/דנה") keep one clause; anything else ends it.
      gap = /^[ \t/*]*$/.test(part) ? "" : part;
      if (words.length > 0) {
        words[words.length - 1].breakAfter = gap;
      }
      continue;
    }
    words.push({ text: part, breakBefore: gap, breakAfter: "" });
    gap = "";
  }
  return words;
}

/** The name stands alone between breaks: "די, דוד, נו", but not a signature. */
function isCalledAlone(word: Word, isFirst: boolean): boolean {
  return (
    isFirst ||
    !word.breakBefore.includes("\n") ||
    /^\s*[,!?]/.test(word.breakAfter)
  );
}

function wordsBeforeInClause(words: Array<Word>, index: number): number {
  let start = index;
  while (start > 0 && !words[start].breakBefore) {
    start--;
  }
  return index - start;
}

function isCalledAt(words: Array<Word>, index: number): boolean {
  const word = words[index];
  const isFirst = index === 0;
  const opens = isFirst || word.breakBefore !== "";
  const closes = index === words.length - 1 || word.breakAfter !== "";
  const next = words[index + 1]?.text ?? "";
  if (word.breakBefore.includes(":")) {
    return false;
  }
  if (opens && closes) {
    return isCalledAlone(word, isFirst);
  }
  if (next === "יש" && ABOUT_HIM.has(words[index + 2]?.text)) {
    return false;
  }
  if (isFirst) {
    return !SPEAKS_ABOUT.has(next);
  }
  const speaksTo = SPEAKS_TO.has(next) || /^ת\p{L}{2,}$/u.test(next);
  if (opens) {
    return speaksTo;
  }
  const previous = words[index - 1].text;
  if (GREETINGS.has(previous)) {
    return true;
  }
  if (isPartOfSentence(previous, words[index - 2]?.text)) {
    return false;
  }
  return closes
    ? wordsBeforeInClause(words, index) <= MAX_WORDS_BEFORE_NAME
    : speaksTo;
}

/** The words before the name make it a third person or a lead. */
function isPartOfSentence(previous: string, beforePrevious: string): boolean {
  return (
    NAMES_THIRD_PERSON.has(previous) ||
    (previous.startsWith("ש") && !SHIN_GREETINGS.has(previous)) ||
    (LEAD_QUALIFIERS.has(previous) && LEAD_WORDS.has(beforePrevious))
  );
}

/** Joins each run of words that spells the name into one word. */
function joinName(words: Array<Word>, name: string): Array<Word> {
  const parts = name.split(" ");
  const joined: Array<Word> = [];
  for (let i = 0; i < words.length; i++) {
    const run = words.slice(i, i + parts.length);
    const spellsName =
      parts.length > 1 &&
      run.length === parts.length &&
      run.every((word, j) => word.text === parts[j]) &&
      run.slice(1).every((word) => !word.breakBefore);
    if (!spellsName) {
      joined.push(words[i]);
      continue;
    }
    i += parts.length - 1;
    joined.push({ ...run[0], text: name, breakAfter: words[i].breakAfter });
  }
  return joined;
}

function callsName(text: string, names: Array<string>): boolean {
  const cleanNames = names.map((name) =>
    name.trim().toLowerCase().replace(/\s+/g, " "),
  );
  const wanted = new Set(cleanNames);
  const words = cleanNames.reduce(joinName, readWords(text.toLowerCase()));
  return words.some((word, index) => {
    if (wanted.has(word.text)) {
      return isCalledAt(words, index);
    }
    // "דנה ודוד ברוכים הבאים"
    return (
      word.text.startsWith("ו") &&
      wanted.has(word.text.slice(1)) &&
      !word.breakAfter &&
      SPEAKS_TO.has(words[index + 1]?.text)
    );
  });
}
