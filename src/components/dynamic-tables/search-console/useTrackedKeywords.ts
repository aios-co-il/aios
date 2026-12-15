import { useEffect, useState } from "react";
import Papa from "papaparse";
import { toast } from "sonner";

/** Column names a keyword CSV may use, first match wins. */
const CSV_KEYWORD_COLUMNS = ["keyword", "ביטוי", "query", "מילת מפתח"];

/**
 * The tracked phrase list: seeded (and refreshed) from the parent's Ahrefs
 * phrases, which also turns on the tracked-only filter, plus phrases the
 * user adds by hand or from a CSV file.
 */
export function useTrackedKeywords(seedTrackedKeywords: Array<string>) {
  const [trackedKeywords, setTrackedKeywords] = useState<Array<string>>([]);
  const [newKeyword, setNewKeyword] = useState("");
  const [showTrackedOnly, setShowTrackedOnly] = useState(false);
  const seedKey = seedTrackedKeywords.join("\u0001");

  useEffect(() => {
    if (!seedTrackedKeywords || seedTrackedKeywords.length === 0) {
      return;
    }
    setTrackedKeywords((prev) => [
      ...new Set([
        ...seedTrackedKeywords
          .map((k) => String(k || "").trim())
          .filter(Boolean),
        ...prev,
      ]),
    ]);
    setShowTrackedOnly(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seedKey]);

  /** Adds the typed phrase once. */
  function addKeyword() {
    if (newKeyword.trim() && !trackedKeywords.includes(newKeyword.trim())) {
      setTrackedKeywords((prev) => [...prev, newKeyword.trim()]);
      setNewKeyword("");
    }
  }

  /** Adds every phrase of a CSV file's keyword column (or first column). */
  function loadCsv(file: File) {
    Papa.parse(file, {
      complete: (results) => {
        const keywords = csvKeywords(results.data);
        if (keywords.length > 0) {
          setTrackedKeywords((prev) => [...new Set([...prev, ...keywords])]);
          toast.success(`נטענו ${keywords.length} ביטויים מהקובץ`);
        } else {
          toast.error("לא נמצאו ביטויים בקובץ");
        }
      },
      header: true,
      skipEmptyLines: true,
    });
  }

  return {
    seedKey,
    trackedKeywords,
    newKeyword,
    setNewKeyword,
    showTrackedOnly,
    toggleTrackedOnly: () => setShowTrackedOnly((v) => !v),
    addKeyword,
    removeKeyword: (keyword: string) =>
      setTrackedKeywords((prev) => prev.filter((k) => k !== keyword)),
    clearAllKeywords: () => setTrackedKeywords([]),
    loadCsv,
  };
}

/** The non-empty phrases of parsed CSV rows. */
function csvKeywords(rows: Array<unknown>): Array<string> {
  const keywords: Array<string> = [];
  for (const row of rows as Array<Record<string, unknown>>) {
    const named = CSV_KEYWORD_COLUMNS.map((c) => row[c]).find(Boolean);
    const keyword =
      named || (Array.isArray(row) ? row[0] : Object.values(row)[0]);
    if (keyword && typeof keyword === "string" && keyword.trim()) {
      keywords.push(keyword.trim());
    }
  }
  return keywords;
}
