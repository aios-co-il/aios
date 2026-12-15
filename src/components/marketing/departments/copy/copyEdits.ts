import {
  type StoredCopyVariation,
  copyBlockLabel,
} from "@/components/marketing/departments/creative/copyVariations";
import type { CopyConcept } from "@/components/marketing/copyConcepts";

/** Flips the approval of the entry with the id, stamping when it was approved. */
export function toggleApproval<
  T extends { id: string; approved?: boolean; approvedAt?: string | null },
>(entries: Array<T>, id: string, now: string): Array<T> {
  return entries.map((entry) =>
    entry.id === id
      ? {
          ...entry,
          approved: !entry.approved,
          approvedAt: !entry.approved ? now : null,
        }
      : entry,
  );
}

/** Unlinks a deleted variation from every concept that used it. */
export function unlinkCopy(
  concepts: Array<CopyConcept>,
  copyId: string,
): Array<CopyConcept> {
  return concepts.map((concept) =>
    concept.copyId === copyId
      ? { ...concept, copyId: "", copyKey: "", copyAngle: "" }
      : concept,
  );
}

/** Sets the concept's main copy to the variation, or clears it when none is given. */
export function assignCopy(
  concepts: Array<CopyConcept>,
  conceptId: string,
  copy: StoredCopyVariation | undefined,
): Array<CopyConcept> {
  return concepts.map((concept) =>
    concept.id === conceptId
      ? {
          ...concept,
          copyId: copy?.id ?? "",
          copyKey: copy?.key ?? "",
          copyAngle: copy ? copyBlockLabel(copy) : "",
        }
      : concept,
  );
}
