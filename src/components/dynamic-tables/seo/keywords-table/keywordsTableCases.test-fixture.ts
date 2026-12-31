import type { KeywordTab } from "./useKeywordTab";
import { useState } from "react";
import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";
import type { LangFilter } from "./keywordLang";
import type { SeoKeyword } from "./seoKeyword";

/** Every mark, toast and callback of the current flow. */
export const kt: { log: Array<string> } = { log: [] };

/** Records one observable effect. */
export function rec(kind: string, v?: unknown) {
  kt.log.push(kind + " " + JSON.stringify(v ?? null));
}

const PHRASES = [
  "רופא שיניים תל אביב",
  "dental implants",
  "השתלות שיניים",
  "acme",
  "acme dental",
  "מחיר כתר",
  "teeth whitening",
  "יישור שיניים שקוף",
  "שיניים",
  "  ",
  "best dentist near me",
  "מרפאת שיניים",
];

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(r() * list.length)];
}

/** Some seeded keyword rows. */
function rows(r: () => number, max: number): Array<SeoKeyword> {
  return Array.from({ length: Math.floor(r() * (max + 1)) }, () => ({
    keyword: pickOf(r, PHRASES),
    position: pickOf(r, [1, 3, 8, 15, 27, 60, null]),
    position_3month: pickOf(r, [null, 2, 12, 40]),
    position_yearly: pickOf(r, [null, 5, 30]),
    position_prev_month: pickOf(r, [null, 4, 9]),
    volume: pickOf(r, [0, 50, 1200]),
    traffic: pickOf(r, [0, 7, 300]),
    url: pickOf(r, [null, "https://acme.co.il/a"]),
    gsc_clicks: pickOf(r, [undefined, 0, 14]),
    gsc_impressions: pickOf(r, [undefined, 90, 2000]),
    gsc_ctr: pickOf(r, [undefined, 0.02, 0.1]),
  }));
}

/** One seeded table: its props and the clicks to make. */
export function keywordsTableCase(seed: number) {
  const r = prng(seed * 8123 + 29);
  return {
    props: {
      keywords: rows(r, 8),
      trackedKeywords: r() < 0.2 ? undefined : rows(r, 4),
      gscOnlyKeywords: r() < 0.3 ? undefined : rows(r, 3),
      hasGscData: r() < 0.5,
      show3Month: r() < 0.5,
      showYearly: r() < 0.5,
      defaultTab: pickOf<KeywordTab | undefined>(r, [
        undefined,
        "top10",
        "tracked",
        "all",
      ]),
      relevanceReadOnly: r() < 0.25,
      initialLangFilter: pickOf<LangFilter | undefined>(r, [
        undefined,
        "all",
        "he",
        "en",
      ]),
    },
    forceRelevant: r() < 0.7 ? [] : [pickOf(r, PHRASES)],
    forceIrrelevant: r() < 0.6 ? [] : [pickOf(r, PHRASES)],
    clicks: Array.from({ length: 5 }, () => r()),
  };
}

/** A stateful stand-in for useSeoKeywordRelevance. */
export function useFakeRelevance(
  initial: { forceRelevant: Array<string>; forceIrrelevant: Array<string> },
  readOnly: boolean,
) {
  const [forceRelevant, setRelevant] = useState(initial.forceRelevant);
  const [forceIrrelevant, setIrrelevant] = useState(initial.forceIrrelevant);
  return {
    forceRelevant,
    forceIrrelevant,
    ready: true,
    reload: () => {},
    markRelevant: (k: string) => {
      rec("markRelevant", k);
      setRelevant((l) => [...l, k]);
      setIrrelevant((l) => l.filter((x) => x !== k));
    },
    markIrrelevant: (k: string) => {
      rec("markIrrelevant", k);
      setIrrelevant((l) => [...l, k]);
      setRelevant((l) => l.filter((x) => x !== k));
    },
    readOnly,
  };
}
