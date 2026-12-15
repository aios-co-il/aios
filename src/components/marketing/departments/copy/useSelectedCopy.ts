import type { AgencyRow, ClientRow, CopyItem } from "./types";
import {
  approvedCopyConcepts,
  copyConceptsGenerateGate,
  parseCopyConceptsFromPayload,
} from "@/components/marketing/copyConcepts";
import {
  approvedCopyVariations,
  hydrateCopyVariations,
  parseCopyVariationsFromPayload,
} from "@/components/marketing/departments/creative/copyVariations";
import { asText, readChat } from "./copyText";
import { useMemo } from "react";

/** The selected project's chat, copy, variations, concepts and owner names. */
export function useSelectedCopy(
  selected: CopyItem | null,
  clients: Array<ClientRow>,
  agencies: Array<AgencyRow>,
) {
  const chat = useMemo(
    () => readChat(selected?.payload ?? null),
    [selected?.payload],
  );
  const copyText = asText(selected?.payload?.copy_text);
  const copyVariations = useMemo(() => {
    try {
      return hydrateCopyVariations(
        copyText,
        parseCopyVariationsFromPayload(selected?.payload),
      );
    } catch {
      return [];
    }
  }, [copyText, selected?.payload]);
  const approvedCopies = useMemo(
    () => approvedCopyVariations(copyVariations),
    [copyVariations],
  );
  const conceptGate = useMemo(
    () =>
      copyConceptsGenerateGate({
        title: selected?.title ?? "",
        brief: asText(selected?.payload?.brief_text),
        copyText,
        variationCount: copyVariations.filter((item) => item.text.trim())
          .length,
      }),
    [copyText, copyVariations, selected?.payload?.brief_text, selected?.title],
  );
  const concepts = useMemo(
    () => parseCopyConceptsFromPayload(selected?.payload),
    [selected?.payload],
  );
  const approvedConcepts = useMemo(
    () => approvedCopyConcepts(concepts),
    [concepts],
  );
  const owner = clients.find((client) => client.id === selected?.client_id);
  const clientName = owner?.name;
  const agencyName = agencies.find(
    (agency) => agency.id === owner?.agency_id,
  )?.name;

  return {
    chat,
    copyText,
    copyVariations,
    approvedCopies,
    conceptGate,
    concepts,
    approvedConcepts,
    clientName,
    agencyName,
  };
}

export type SelectedCopy = ReturnType<typeof useSelectedCopy>;
