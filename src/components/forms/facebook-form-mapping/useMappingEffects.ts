/* eslint-disable @typescript-eslint/no-explicit-any -- integration settings JSON is untyped */
import { useEffect } from "react";
import {
  DEFAULT_MAPPINGS,
  type FacebookForm,
  type FormField,
  type FormMapping,
} from "./types";
import type { EditorState } from "./useEditorState";

/**
 * Loads the saved mapping when a form is chosen (or the defaults for a form
 * not mapped yet), and the saved page.
 */
export function useMappingEffects(
  s: EditorState,
  existingSettings: any,
  formsData: any,
) {
  const { selectedFormId } = s;
  useEffect(() => {
    if (selectedFormId && existingSettings?.form_mappings?.[selectedFormId]) {
      const mapping = existingSettings.form_mappings[
        selectedFormId
      ] as FormMapping;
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
    if (existingSettings?.page_id) {
      s.setSelectedPageId(existingSettings.page_id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setter is stable
  }, [existingSettings]);
}
