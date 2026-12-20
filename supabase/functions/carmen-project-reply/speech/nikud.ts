/**
 * Hebrew vowel points (nikud) from Dicta's Nakdan for the spoken text only, as the videos get
 * them (render-worker/src/providers/nakdan.ts and jobs/nikud.ts; change together). A word already
 * pointed, such as a pronunciation, keeps its own points. Any failure speaks the text without nikud.
 */

const NAKDAN_URL = "https://nakdan-2-0.loadbalancer.dicta.org.il/api";
/** How long the voice waits for nikud before it speaks without it. */
const NAKDAN_TIMEOUT_MS = 6_000;
const POINTS = /[\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]/g;
const POINTED_LETTER =
  /[\u05D0-\u05EA][\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]/;
/** Matres lectionis: Nakdan may drop them (בוקר → בֹּקֶר) and still say the same word. */
const MATRES = new Set(["ו", "י"]);

type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

/** The text with nikud, or as it was when Nakdan fails, is slow or changes the words. */
export async function withNikud(
  text: string,
  signal: AbortSignal,
  fetcher: FetchLike = fetch,
): Promise<string> {
  if (!/[\u05D0-\u05EA]/.test(text)) {
    return text;
  }
  try {
    const response = await fetcher(NAKDAN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(nakdanBody(stripNikud(text))),
      signal: AbortSignal.any([signal, AbortSignal.timeout(NAKDAN_TIMEOUT_MS)]),
    });
    if (!response.ok) {
      throw new Error(`nakdan ${response.status}`);
    }
    const words: unknown = await response.json();
    if (!Array.isArray(words) || words.length === 0) {
      throw new Error("nakdan returned no words");
    }
    return mergeVocalized(text, words.map(pointedWord).join("")) ?? text;
  } catch (error) {
    console.error(
      "[carmen-project-reply] nikud skipped:",
      error instanceof Error ? error.message : String(error),
    );
    return text;
  }
}

/** Modern Hebrew, no morphology, no meteg. */
function nakdanBody(data: string) {
  return {
    task: "nakdan",
    data,
    genre: "modern",
    addmorph: false,
    keepqq: false,
    nodageshdefmem: false,
    patachma: false,
    keepmetagim: false,
  };
}

/** A word's best reading without Nakdan's prefix marks ("שֶׁ|לָּנוּ"), else the word as sent. */
function pointedWord(entry: {
  word?: string;
  sep?: boolean;
  options?: Array<string | [string, unknown]>;
}): string {
  const word = String(entry?.word ?? "");
  const option = entry?.sep ? null : entry?.options?.[0];
  const best = Array.isArray(option) ? option[0] : option;
  return typeof best === "string" && best ? best.replace(/\|/g, "") : word;
}

/** The text without nikud. */
export function stripNikud(text: string): string {
  return text.replace(POINTS, "");
}

/**
 * The text with each word in its pointed form from `candidate`, or null when the candidate has
 * another number of words. A word keeps its own spelling when it is already pointed or the
 * candidate changed more than points and dropped ו/י. Whitespace stays the text's.
 */
export function mergeVocalized(text: string, candidate: string) {
  const pointed = candidate.split(/\s+/).filter(Boolean);
  const runs = text.match(/\s+|\S+/g) ?? [];
  if (runs.filter((run) => /\S/.test(run)).length !== pointed.length) {
    return null;
  }
  let at = 0;
  return runs
    .map((run) => {
      if (!/\S/.test(run)) {
        return run;
      }
      const word = pointed[at++];
      return POINTED_LETTER.test(run) || !sameWord(run, word) ? run : word;
    })
    .join("");
}

/** True when the candidate spells the word with nothing changed but some ו/י left out. */
export function sameWord(word: string, candidate: string): boolean {
  const written = Array.from(stripNikud(word).normalize("NFC"));
  const said = Array.from(stripNikud(candidate).normalize("NFC"));
  let at = 0;
  for (const letter of written) {
    if (letter === said[at]) {
      at++;
    } else if (!MATRES.has(letter)) {
      return false;
    }
  }
  return at === said.length;
}
