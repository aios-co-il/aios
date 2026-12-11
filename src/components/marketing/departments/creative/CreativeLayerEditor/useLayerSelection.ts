import { useEffect, useState } from "react";

import type { CreativeVariation } from "../types";

/** Edit mode (controlled or internal) and the selected layer, reset when edit mode or the variation changes. */
export function useLayerSelection(
  variation: CreativeVariation,
  editing: boolean | undefined,
  onEditingChange: ((editing: boolean) => void) | undefined,
) {
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [internalEditing, setInternalEditing] = useState(false);
  const isEditing = editing ?? internalEditing;
  const setEditing = onEditingChange ?? setInternalEditing;

  useEffect(() => {
    if (!isEditing) {
      setSelectedLayerId(null);
      return;
    }
    setSelectedLayerId((current) => {
      const layers = variation.layers ?? [];
      if (current && layers.some((layer) => layer.id === current)) {
        return current;
      }
      return (
        layers.find((layer) => layer.type === "text")?.id ??
        layers.find((layer) => layer.type !== "background")?.id ??
        null
      );
    });
    // Pick a layer only when edit mode or the variation changes, not on every layer edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditing, variation.id]);

  return { selectedLayerId, setSelectedLayerId, isEditing, setEditing };
}
