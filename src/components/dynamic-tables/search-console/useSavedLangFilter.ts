import { useEffect, useState } from "react";
import type { LangFilter } from "./gscQueries";

/**
 * The query language filter, starting from the parent's saved value and
 * following it when it changes; a change is told to the parent, which saves it.
 */
export function useSavedLangFilter(
  initialLangFilter: LangFilter | undefined,
  onLangFilterChange: ((lang: LangFilter) => void) | undefined,
) {
  const [langFilter, setLangFilterState] = useState<LangFilter>(
    initialLangFilter ?? "all",
  );

  // Sync if parent changes saved value
  useEffect(() => {
    if (initialLangFilter && initialLangFilter !== langFilter) {
      setLangFilterState(initialLangFilter);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLangFilter]);

  /** Sets the language filter and tells the parent, which saves it. */
  function setLangFilter(next: LangFilter) {
    setLangFilterState(next);
    onLangFilterChange?.(next);
  }

  return { langFilter, setLangFilter };
}
