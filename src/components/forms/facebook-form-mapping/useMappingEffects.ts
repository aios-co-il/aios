import type { StoredFacebookSettings } from "./useMappingData";
import { parseFormMappings, getStoredPageId } from "./formMappings";
import { useEffect } from "react";
import { DEFAULT_MAPPINGS, type FacebookForm, type FormField } from "./types";
import type { EditorState } from "./useEditorState";

/**
 * Loads the saved mapping when a form is chosen (or the defaults for a form
 * not mapped yet), and the saved page.
 */
export function useMappingEffects(
  s: EditorState,
  existingSettings: StoredFacebookSettings | null | undefined,
  formsData: { forms: Array<FacebookForm> } | undefined,
) {
  const { selectedFormId } = s;
  const mappings = parseFormMappings(existingSettings ?? null);
  useEffect(() => {
    if (selectedFormId && mappings[selectedFormId]) {
      const mapping = mappings[selectedFormId];
      s.applyMappingRouting(mapping);
      // Support both legacy single and new multi-select
      const legacyId = mapping.sales_person_id;
      const multiIds = mapping.sales_person_ids || [];
      if (multiIds.length > 0) {
        s.setSelectedSalesPersonIds(multiIds);
      } else if (legacyId) {
        s.setSelectedSalesPersonIds([legacyId]);
      } else {
        s.setSelectedSalesPersonIds([]);
      }
      s.setSelectedTag(mapping.tag_id || "");
    } else if (selectedFormId) {
      // Set default mappings for new form
      const form = formsData?.forms?.find(
        (f: FacebookForm) => f.id === selectedFormId,
      );
      if (form) {
        const defaultMappings: Record<string, string> = {};
        form.fields.forEach((field: FormField) => {
          if (DEFAULT_MAPPINGS[field.key]) {
            defaultMappings[field.key] = DEFAULT_MAPPINGS[field.key];
          }
        });
        s.setFieldMappings(defaultMappings);
      }
      s.setSelectedSalesPersonIds([]);
      s.setSelectedTag("");
      s.setSelectedClient("none");
      s.setCreateCrmLead(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- same triggers as before the split; setters are stable
  }, [selectedFormId, existingSettings, formsData]);

  // Load existing page_id from settings
  useEffect(() => {
    const pageId = getStoredPageId(existingSettings);
    if (pageId) {
      s.setSelectedPageId(pageId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setter is stable
  }, [existingSettings]);
}
