/* eslint-disable @typescript-eslint/no-explicit-any -- preview rows are untyped */
import { useMemo } from "react";
import { addNewStatuses } from "./newStatuses";
import { addNewTags } from "./newTags";
import type {
  ChatTagRow,
  FieldMapping,
  LeadStatusRow,
  NewValueItem,
  SheetRow,
} from "./types";

/** A system field as the mapping step offers it. */
export type SystemField = {
  key: string;
  label: string;
  required: boolean;
  visible: boolean;
};

/**
 * What the mapping and preview steps show from the file and its mapping:
 * unmapped required fields, statuses and tags to create, update columns,
 * mapped fields and the first five rows.
 */
export function useImportDerived(
  rawData: Array<SheetRow>,
  mappings: Array<FieldMapping>,
  systemFields: Array<SystemField>,
  existingStatuses: Array<LeadStatusRow>,
  existingTags: Array<ChatTagRow>,
) {
  const missingRequiredFields = useMemo(() => {
    const requiredFields = systemFields.filter((f) => f.required);
    return requiredFields.filter(
      (rf) => !mappings.some((m) => m.systemField === rf.key),
    );
  }, [mappings, systemFields]);

  // Detect new statuses and tags that need to be created
  const detectNewValues = useMemo(() => {
    const newItems: Array<NewValueItem> = [];
    addNewStatuses(newItems, mappings, rawData, existingStatuses);
    addNewTags(newItems, mappings, rawData, existingTags);
    return newItems;
  }, [mappings, rawData, existingStatuses, existingTags]);

  // Count update columns mapped
  const updateColumnsCount = useMemo(() => {
    return mappings.filter((m) => m.systemField === "updates").length;
  }, [mappings]);

  // Get mapped fields (excluding 'updates' which is handled separately)
  const mappedFields = useMemo(() => {
    return systemFields.filter(
      (f) =>
        f.key !== "updates" && mappings.some((m) => m.systemField === f.key),
    );
  }, [systemFields, mappings]);

  const previewData = useMemo(() => {
    if (rawData.length === 0) {
      return [];
    }

    return rawData.slice(0, 5).map((row) => {
      const mapped: Record<string, any> = {};
      mappings.forEach((m) => {
        if (m.systemField && m.systemField !== "updates") {
          mapped[m.systemField] = row[m.csvColumn];
        }
      });
      return mapped;
    });
  }, [rawData, mappings]);

  return {
    missingRequiredFields,
    detectNewValues,
    updateColumnsCount,
    mappedFields,
    previewData,
  };
}
