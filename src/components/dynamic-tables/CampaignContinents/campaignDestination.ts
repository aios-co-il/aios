import { destinationPattern, normalizeName } from "./campaignContinent";
import { DESTINATIONS } from "./continentDestinations";

/**
 * Other spellings and parts of a destination, by the name its rows show. The
 * two platforms' campaigns are named by hand, so the same trip is "טנזניה" on
 * one and "טנזינה" on the other.
 */
const SAME_DESTINATION: Record<string, Array<string>> = {
  טנזניה: ["טנזינה"],
  מדגסקר: ["מדגקסר"],
  ויאטנם: ["וייטנאם", "וייטנם"],
  סין: ["חרבין"],
  מיאנמר: ["בורמה"],
  גאורגיה: ["גיאורגיה"],
  "אזרבייג'ן": ["קרבאך", "נחצ'יבאן"],
  קירגיזסטן: ["קרג'יסטן"],
  אוזבקיסטן: ["אוזביקסטין"],
  פלופונז: ["פלופונס", "פולפונזיה", "פטראס"],
  "האיים הקנריים": [
    "קנריים",
    "קאנריים",
    "לנזרוטה",
    "לאנזרוטה",
    "לה פאלמה",
    "טנריף",
  ],
  "האיים האזוריים": ["אזוריים"],
  שוודיה: ["שבדיה"],
  פולינזיה: ["פולינזיים"],
  גויאנות: ["גיאנה"],
  אנטארקטיקה: ["אנטרטיקה"],
  'ארה"ב': ["ארצות הברית"],
};

/**
 * Destinations the pairing tells apart and the continents list does not:
 * "דרום אפריקה" is a country, not the south of the continent.
 */
const PAIRING_ONLY = ["דרום אפריקה"];

/** Trip styles that pair campaigns whose name says no destination. */
const THEMES: Record<string, Array<string>> = {
  "קרוס קאנטרי": ["קרוס קאנטרי", "קרוס קנטרי"],
  חורף: ["חורף"],
  טרקים: ["טרקים", "טרק"],
  פסח: ["פסח"],
};

type Matcher = { title: string; pattern: RegExp };

const DESTINATION_MATCHERS: Array<Matcher> = matchersOf([
  ...[...Object.values(DESTINATIONS).flat(), ...PAIRING_ONLY].map(
    (name) => [name, name] as const,
  ),
  ...Object.entries(SAME_DESTINATION).flatMap(([title, names]) =>
    names.map((name) => [title, name] as const),
  ),
]);

const THEME_MATCHERS: Array<Matcher> = matchersOf(
  Object.entries(THEMES).flatMap(([title, names]) =>
    names.map((name) => [title, name] as const),
  ),
);

/**
 * The destinations a campaign's name mentions, in the order it mentions them;
 * its trip styles when it names none, and nothing when it has neither.
 */
export function campaignDestinations(name: string): Array<string> {
  const text = normalizeName(name);
  const destinations = mentionedTitles(text, DESTINATION_MATCHERS);
  return destinations.length > 0
    ? destinations
    : mentionedTitles(text, THEME_MATCHERS);
}

/** Each title's matcher; a spelling listed twice keeps the title given last. */
function matchersOf(
  names: Array<readonly [title: string, name: string]>,
): Array<Matcher> {
  const titleByName = new Map(names.map(([title, name]) => [name, title]));
  return [...titleByName].map(([name, title]) => ({
    title,
    pattern: destinationPattern(name),
  }));
}

/** The titles whose spelling appears in the text, by where they appear. */
function mentionedTitles(
  text: string,
  matchers: Array<Matcher>,
): Array<string> {
  const found = matchers.flatMap(({ title, pattern }) => {
    const match = pattern.exec(text);
    return match ? [{ title, at: match.index }] : [];
  });
  found.sort((a, b) => a.at - b.at);
  return [...new Set(found.map(({ title }) => title))];
}
