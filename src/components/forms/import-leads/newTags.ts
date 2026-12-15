import { inferLeadSource, leadOriginTagNames } from "@/lib/leadFields";
import {
  DEFAULT_COLORS,
  type ChatTagRow,
  type FieldMapping,
  type NewValueItem,
  type SheetRow,
} from "./types";

/**
 * Adds to `newItems` the tags the import would attach (tag columns, and the
 * origin tags of each row's campaign and source) that the tenant lacks.
 */
export function addNewTags(
  newItems: Array<NewValueItem>,
  mappings: Array<FieldMapping>,
  rawData: Array<SheetRow>,
  existingTags: Array<ChatTagRow>,
) {
  // Check for ALL columns mapped to tags (support multiple columns)
  const tagsMappings = mappings.filter((m) => m.systemField === "tags");
  const campaignMappings = mappings.filter(
    (m) => m.systemField === "campaign_name",
  );
  const sourceMappings = mappings.filter((m) => m.systemField === "source");
  const existingTagNames = existingTags.map((t) => t.name.toLowerCase().trim());
  const uniqueTags = new Set<string>();

  if (tagsMappings.length > 0) {
    rawData.forEach((row) => {
      // Loop through ALL columns mapped to tags
      tagsMappings.forEach((tagsMapping) => {
        const val = row[tagsMapping.csvColumn];
        if (val && String(val).trim()) {
          // Split by comma in case multiple tags
          const tags = String(val)
            .split(",")
            .map((t) => t.trim())
            .filter((t) => t);
          tags.forEach((tag) => uniqueTags.add(tag));
        }
      });
    });
  }

  if (campaignMappings.length > 0 || sourceMappings.length > 0) {
    rawData.forEach((row) => {
      let campaign = "";
      campaignMappings.forEach((mapping) => {
        const val = row[mapping.csvColumn];
        if (val && String(val).trim()) {
          campaign = String(val).trim();
        }
      });
      let sourceRaw = "";
      sourceMappings.forEach((mapping) => {
        const val = row[mapping.csvColumn];
        if (val && String(val).trim()) {
          sourceRaw = String(val).trim();
        }
      });
      const source = sourceRaw ? inferLeadSource(sourceRaw) : "paid_ads";
      leadOriginTagNames({ campaign_name: campaign || null, source }).forEach(
        (tag) => {
          uniqueTags.add(tag);
        },
      );
    });
  }

  let colorIdx = 0;
  uniqueTags.forEach((tag) => {
    const normalizedTag = tag.toLowerCase().trim();
    if (!existingTagNames.includes(normalizedTag)) {
      if (
        !newItems.some(
          (item) =>
            item.value.toLowerCase() === normalizedTag && item.type === "tag",
        )
      ) {
        newItems.push({
          value: tag,
          color: DEFAULT_COLORS[colorIdx % DEFAULT_COLORS.length],
          type: "tag",
        });
        colorIdx++;
      }
    }
  });
}
