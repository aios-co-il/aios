import { useState } from "react";
import { mappingSalesPersonIds, type FormMapping } from "./types";

/** Every piece of the section's UI state, with the setters. */
export function useEditorState() {
  const [selectedPageId, setSelectedPageId] = useState<string>("");
  const [manualPageId, setManualPageId] = useState<string>("");
  const [manualPageToken, setManualPageToken] = useState<string>("");
  const [showManualPageInput, setShowManualPageInput] =
    useState<boolean>(false);
  const [selectedFormId, setSelectedFormId] = useState<string>("");
  const [fieldMappings, setFieldMappings] = useState<Record<string, string>>(
    {},
  );
  const [selectedAgency, setSelectedAgency] = useState<string>("");
  const [selectedClient, setSelectedClient] = useState<string>("none");
  const [createCrmLead, setCreateCrmLead] = useState(true);
  const [selectedSalesPersonIds, setSelectedSalesPersonIds] = useState<
    Array<string>
  >([]);
  const [selectedTag, setSelectedTag] = useState<string>("");
  const [pageTokens, setPageTokens] = useState<Record<string, string>>({});
  const [pageSearchQuery, setPageSearchQuery] = useState<string>("");
  const [isAddingNewForm, setIsAddingNewForm] = useState<boolean>(false);
  const [editingFormId, setEditingFormId] = useState<string | null>(null);

  /** Loads a saved mapping's routing into the fields (not its tag). */
  function applyMappingRouting(mapping: FormMapping) {
    setFieldMappings(mapping.field_mappings || {});
    setSelectedAgency(mapping.agency_id || "");
    setSelectedClient(mapping.client_id || "none");
    setCreateCrmLead(mapping.create_crm_lead !== false);
  }

  /** Opens a saved form's mapping for editing. */
  function startEditing(
    formId: string,
    mapping: FormMapping & { page_id?: string | null },
    settingsPageId: string | undefined,
  ) {
    setEditingFormId(formId);
    setSelectedPageId(mapping.page_id || settingsPageId || "");
    setSelectedFormId(formId);
    applyMappingRouting(mapping);
    setSelectedSalesPersonIds(mappingSalesPersonIds(mapping));
  }

  /** Leaves the editor without saving. */
  function cancelEditing() {
    setIsAddingNewForm(false);
    setEditingFormId(null);
    setSelectedFormId("");
    setFieldMappings({});
    setSelectedAgency("");
    setSelectedSalesPersonIds([]);
  }

  /** Leaves the editor after a save and clears every routing field. */
  function finishSaving() {
    setIsAddingNewForm(false);
    setEditingFormId(null);
    setSelectedFormId("");
    setFieldMappings({});
    setSelectedAgency("");
    setSelectedClient("none");
    setCreateCrmLead(true);
    setSelectedSalesPersonIds([]);
    setSelectedTag("");
  }

  return {
    selectedPageId,
    setSelectedPageId,
    manualPageId,
    setManualPageId,
    manualPageToken,
    setManualPageToken,
    showManualPageInput,
    setShowManualPageInput,
    selectedFormId,
    setSelectedFormId,
    fieldMappings,
    setFieldMappings,
    selectedAgency,
    setSelectedAgency,
    selectedClient,
    setSelectedClient,
    createCrmLead,
    setCreateCrmLead,
    selectedSalesPersonIds,
    setSelectedSalesPersonIds,
    selectedTag,
    setSelectedTag,
    pageTokens,
    setPageTokens,
    pageSearchQuery,
    setPageSearchQuery,
    isAddingNewForm,
    setIsAddingNewForm,
    editingFormId,
    setEditingFormId,
    applyMappingRouting,
    startEditing,
    cancelEditing,
    finishSaving,
  };
}

/** The section's UI state. */
export type EditorState = ReturnType<typeof useEditorState>;
