import { useEffect, useState } from "react";
import { resolveLinkedCrmTableId } from "@/lib/seoDomain";
import type { LinkedTable } from "./seoTableLinks";

/** Inputs for picking the linked GA or GSC table. */
interface LinkedTableIdOptions {
  savedId: string;
  tables: Array<LinkedTable>;
  clientId: string;
  seoTableId: string | undefined;
  /** Saves a resolved id that differs from the saved one. */
  save: (value: string) => void;
}

/**
 * The selected GA or GSC table: the saved link when it still fits, else the
 * best candidate, which is then saved back to the SEO table.
 */
export function useLinkedTableId({
  savedId,
  tables,
  clientId,
  seoTableId,
  save,
}: LinkedTableIdOptions) {
  const [selectedId, setSelectedId] = useState<string>("");

  useEffect(() => {
    const resolved = resolveLinkedCrmTableId(savedId, tables, clientId);
    setSelectedId(resolved);
    if (resolved && resolved !== savedId && seoTableId) {
      save(resolved);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- save is a new closure each render; resolve only when the inputs change
  }, [savedId, tables, clientId, seoTableId]);

  return [selectedId, setSelectedId] as const;
}
