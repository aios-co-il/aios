import {
  classifyLeadImportStatus,
  looksLikePipelineStatusLabel,
  resolveResponseStatusKey,
} from "@/lib/leadFields";
import {
  DEFAULT_COLORS,
  type FieldMapping,
  type LeadStatusRow,
  type NewValueItem,
  type SheetRow,
} from "./types";

/**
 * Adds to `newItems` the status values in the status columns that match no
 * existing status, pipeline status or response status.
 */
export function addNewStatuses(
  newItems: Array<NewValueItem>,
  mappings: Array<FieldMapping>,
  rawData: Array<SheetRow>,
  existingStatuses: Array<LeadStatusRow>,
) {
  // Check for response_status and mixed pipeline-status columns
  const statusMappings = mappings.filter(
    (m) => m.systemField === "response_status" || m.systemField === "status",
  );
  if (statusMappings.length > 0) {
    const existingStatusLabels = existingStatuses.map((s) =>
      s.label.toLowerCase().trim(),
    );
    const existingStatusKeys = existingStatuses.map((s) =>
      s.status_key.toLowerCase().trim(),
    );
    const uniqueValues = new Set<string>();

    rawData.forEach((row) => {
      statusMappings.forEach((statusMapping) => {
        const val = row[statusMapping.csvColumn];
        if (val && String(val).trim()) {
          uniqueValues.add(String(val).trim());
        }
      });
    });

    let statusColorIdx = 0;
    uniqueValues.forEach((val) => {
      if (looksLikePipelineStatusLabel(val)) {
        return;
      }
      if (resolveResponseStatusKey(val, existingStatuses)) {
        return;
      }
      const classified = classifyLeadImportStatus(val, existingStatuses);
      if (classified.pipelineStatus && classified.pipelineStatus !== "new") {
        return;
      }
      const normalizedVal = val.toLowerCase().trim();
      if (
        !existingStatusLabels.includes(normalizedVal) &&
        !existingStatusKeys.includes(normalizedVal)
      ) {
        if (
          !newItems.some(
            (item) =>
              item.value.toLowerCase() === normalizedVal &&
              item.type === "status",
          )
        ) {
          newItems.push({
            value: val,
            color: DEFAULT_COLORS[statusColorIdx % DEFAULT_COLORS.length],
            type: "status",
          });
          statusColorIdx++;
        }
      }
    });
  }
}
