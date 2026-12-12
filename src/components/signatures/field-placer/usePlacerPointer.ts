/** Placing a new field: a click (not a drag) on an empty spot of the page while a field type is picked. */
import { useCallback, useRef, useState } from "react";
import {
  createDocumentField,
  type DocumentField,
  type SignatureFieldType,
} from "../signatureFieldTypes";
import { DRAG_THRESHOLD_PX, placedPosition } from "./fieldGeometry";

type PointerOptions = {
  containerRef: React.RefObject<HTMLDivElement>;
  fieldsRef: React.MutableRefObject<Array<DocumentField>>;
  currentPage: number;
  onFieldsChange: (fields: Array<DocumentField>) => void;
  setSelectedFieldId: (id: string | null) => void;
};

function isFieldTarget(target: EventTarget | null) {
  return target instanceof HTMLElement && !!target.closest("[data-sig-field]");
}

/** The field type and signer a click will place, and the page box's pointer handlers. */
export function usePlacerPointer(options: PointerOptions) {
  const { containerRef, fieldsRef, currentPage } = options;
  const { onFieldsChange, setSelectedFieldId } = options;
  const [selectedType, setSelectedType] = useState<SignatureFieldType | null>(
    null,
  );
  const [selectedRecipient, setSelectedRecipient] = useState(0);
  const placePointerRef = useRef<{ x: number; y: number } | null>(null);
  const isPlacing = selectedType !== null;

  const placeFieldAt = useCallback(
    (clientX: number, clientY: number) => {
      if (!selectedType) {
        return;
      }

      const container = containerRef.current;
      if (!container) {
        return;
      }

      const rect = container.getBoundingClientRect();
      const field = createDocumentField(
        selectedType,
        placedPosition(selectedType, clientX, clientY, rect, currentPage),
        selectedRecipient,
      );
      onFieldsChange([...fieldsRef.current, field]);
      setSelectedFieldId(field.id);
    },
    [selectedType, selectedRecipient, onFieldsChange, currentPage],
  );

  function onPagePointerDown(e: React.PointerEvent) {
    if (isFieldTarget(e.target)) {
      return;
    }
    if (!isPlacing) {
      setSelectedFieldId(null);
      return;
    }
    placePointerRef.current = { x: e.clientX, y: e.clientY };
  }

  function onPagePointerUp(e: React.PointerEvent) {
    if (!isPlacing || isFieldTarget(e.target)) {
      return;
    }

    const start = placePointerRef.current;
    placePointerRef.current = null;
    if (!start) {
      return;
    }

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
      return;
    }
    placeFieldAt(e.clientX, e.clientY);
  }

  function toggleType(type: SignatureFieldType) {
    setSelectedType((prev) => (prev === type ? null : type));
  }

  return {
    selectedType,
    toggleType,
    selectedRecipient,
    setSelectedRecipient,
    isPlacing,
    onPagePointerDown,
    onPagePointerUp,
  };
}
