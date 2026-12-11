import { useEffect, useState } from "react";
import type { DocumentField } from "@/components/signatures/signatureFieldTypes";
import { initialFieldMap, initialFieldRequired } from "./fieldMapping";

/** The sender's field-to-contact mapping, reloaded per document. */
export function useFieldMapping(
  open: boolean,
  documentId: string | undefined,
  documentFields: Array<DocumentField>,
) {
  const [fieldMap, setFieldMap] = useState<Record<string, string>>({});
  const [fieldRequired, setFieldRequired] = useState<Record<string, boolean>>(
    {},
  );
  const [fieldsOpen, setFieldsOpen] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    setFieldMap(initialFieldMap(documentFields));
    setFieldRequired(initialFieldRequired(documentFields));
    setFieldsOpen(false);
  }, [open, documentId, documentFields]);

  return {
    fieldMap,
    setFieldMap,
    fieldRequired,
    setFieldRequired,
    fieldsOpen,
    setFieldsOpen,
  };
}

export type FieldMappingState = ReturnType<typeof useFieldMapping>;
