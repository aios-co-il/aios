import { useCallback, useMemo, useState } from "react";
import {
  normalizeLeadValueFilterMode,
  type LeadValueFilterMode,
} from "@/lib/leadStageFilter";
import {
  notRelevantStatusKeys,
  withNotRelevantHidden,
} from "./notRelevantFilter";

/** The response-status part of the leads filter dialog and its presets. */
export interface ResponseStatusFilterFields {
  responseStatus: Array<string>;
  responseStatusFilterMode: LeadValueFilterMode;
  showNotRelevant: boolean;
}

/** Reads a saved preset, including the legacy single-string status. */
function fieldsFromPreset(
  preset: Record<string, unknown>,
): ResponseStatusFilterFields {
  const status = preset.responseStatus;
  let responseStatus: Array<string> = [];
  if (typeof status === "string") {
    responseStatus = status === "all" ? [] : [status];
  } else if (Array.isArray(status)) {
    responseStatus = status as Array<string>;
  }
  return {
    responseStatus,
    responseStatusFilterMode: normalizeLeadValueFilterMode(
      preset.responseStatusFilterMode,
    ),
    showNotRelevant: preset.showNotRelevant === true,
  };
}

const NO_RESPONSE_FILTER: ResponseStatusFilterFields = {
  responseStatus: [],
  responseStatusFilterMode: "show",
  showNotRelevant: false,
};

/**
 * The leads screen's response-status filter: what the user chose, the
 * "show not-relevant leads" switch (off by default), and the effective filter
 * the queries run, which hides not-relevant leads while the switch is off.
 */
export function useResponseStatusFilter(
  statuses: ReadonlyArray<{ status_key: string; label: string }>,
) {
  const [fields, setFields] =
    useState<ResponseStatusFilterFields>(NO_RESPONSE_FILTER);
  const notRelevantKeys = useMemo(
    () => notRelevantStatusKeys(statuses),
    [statuses],
  );
  const effective = useMemo(
    () =>
      withNotRelevantHidden(
        {
          selected: fields.responseStatus,
          mode: fields.responseStatusFilterMode,
        },
        fields.showNotRelevant,
        notRelevantKeys,
      ),
    [fields, notRelevantKeys],
  );
  const apply = useCallback((next: ResponseStatusFilterFields) => {
    setFields({
      responseStatus: next.responseStatus,
      responseStatusFilterMode: normalizeLeadValueFilterMode(
        next.responseStatusFilterMode,
      ),
      showNotRelevant: next.showNotRelevant === true,
    });
  }, []);
  const applyPreset = useCallback(
    (preset: Record<string, unknown>) => setFields(fieldsFromPreset(preset)),
    [],
  );
  const reset = useCallback(() => setFields(NO_RESPONSE_FILTER), []);
  const isActive = fields.responseStatus.length > 0 || fields.showNotRelevant;
  return { fields, effective, isActive, apply, applyPreset, reset };
}
