/** Selecting, removing and editing placed fields, through onFieldsChange. */
import type { DocumentField } from "../signatureFieldTypes";
import { nudgedSize } from "./fieldGeometry";
import {
  patchField,
  removeFieldFrom,
  repositionField,
  toggleFieldRequired,
} from "./fieldEdits";

type EditingOptions = {
  fieldsRef: React.MutableRefObject<Array<DocumentField>>;
  onFieldsChange: (fields: Array<DocumentField>) => void;
  selectedFieldId: string | null;
  setSelectedFieldId: (id: string | null) => void;
  currentPage: number;
  setCurrentPage: (page: number) => void;
};

/** Edit handlers for the chips, the selected field's controls and the boxes. */
export function useFieldEditing(options: EditingOptions) {
  const { fieldsRef, onFieldsChange, selectedFieldId } = options;

  function removeField(id: string) {
    onFieldsChange(removeFieldFrom(fieldsRef.current, id));
    if (selectedFieldId === id) {
      options.setSelectedFieldId(null);
    }
  }

  function selectField(field: DocumentField) {
    options.setSelectedFieldId(field.id);
    const page = field.position.page ?? 1;
    if (page !== options.currentPage) {
      options.setCurrentPage(page);
    }
  }

  function nudgeField(id: string, delta: number) {
    onFieldsChange(
      repositionField(fieldsRef.current, id, (position) =>
        nudgedSize(position, delta),
      ),
    );
  }

  function toggleRequired(id: string) {
    onFieldsChange(toggleFieldRequired(fieldsRef.current, id));
  }

  function updateField(id: string, patch: Partial<DocumentField>) {
    onFieldsChange(patchField(fieldsRef.current, id, patch));
  }

  return { removeField, selectField, nudgeField, toggleRequired, updateField };
}
