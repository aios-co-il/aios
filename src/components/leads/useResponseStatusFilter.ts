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

/** The dialog's filters, or a saved preset whose fields are not checked yet. */
type SavedResponseFilter = Partial<
  Record<keyof ResponseStatusFilterFields, unknown>
>;

/** Reads a saved preset, including the legacy single-string status. */
function fieldsFromPreset(
  preset: SavedResponseFilter,
): ResponseStatusFilterFields {
  const status = preset.responseStatus;
  let responseStatus: Array<string> = [];
  if (typeof status === "string") {
    responseStatus = status === "all" ? [] : [status];
  } else if (Array.isArray(status)) {
    responseStatus = status.filter(
      (value): value is string => typeof value === "string",
    );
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
  // Callers pass a fresh statuses array each render; key on the values.
  const keyList = notRelevantStatusKeys(statuses).join("\n");
  const notRelevantKeys = useMemo(() => keyList.split("\n"), [keyList]);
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
  // Takes the dialog's filters or a saved preset's JSON.
  const apply = useCallback(
    (preset: SavedResponseFilter) => setFields(fieldsFromPreset(preset)),
    [],
  );
  const reset = useCallback(() => setFields(NO_RESPONSE_FILTER), []);
  const isActive = fields.responseStatus.length > 0 || fields.showNotRelevant;
  return { fields, effective, isActive, apply, reset };
}
