import { useCallback, useMemo } from "react";
import { toast } from "sonner";

import type { CompositionId } from "@functions/_shared/creative/compositions.ts";
import { buildDesignedCopyLayers } from "../designedLayers";
import { inferLayerShadow, withLayerShadow } from "../layerShadow";
import { isIconLayer } from "../layerMarks";
import type { CreativeLayer } from "../types";
import type { LayerEditorProps } from "./CreativeLayerEditor";
import {
  newIconLayer,
  newLogoLayer,
  newShapeLayer,
  newTextLayer,
} from "./newLayers";

type ShadowPatch = Partial<ReturnType<typeof inferLayerShadow>>;

/** Every change the editor makes to the variation's layers. */
export function useLayerActions(
  props: LayerEditorProps,
  selectedLayerId: string | null,
  setSelectedLayerId: (
    update: (current: string | null) => string | null,
  ) => void,
) {
  const { variation, onChange, copyText, projectTitle, styleId } = props;
  const { logoUrl, brandColors } = props;
  const layers = useMemo(() => variation.layers ?? [], [variation.layers]);
  const selectedLayer =
    layers.find((layer) => layer.id === selectedLayerId) ?? null;

  const updateLayer = useCallback(
    (layerId: string, patch: Partial<CreativeLayer>) => {
      onChange({
        ...variation,
        layers: layers.map((layer) =>
          layer.id === layerId ? { ...layer, ...patch } : layer,
        ),
      });
    },
    [onChange, variation, layers],
  );

  const removeLayer = useCallback(
    (layerId: string) => {
      onChange({
        ...variation,
        layers: layers.filter((layer) => layer.id !== layerId),
      });
      setSelectedLayerId((current) => (current === layerId ? null : current));
    },
    [onChange, variation, layers, setSelectedLayerId],
  );

  /** Append a layer and return its id so the caller can select it. */
  function addLayer(layer: CreativeLayer) {
    onChange({ ...variation, layers: [...layers, layer] });
    return layer.id;
  }

  return {
    layers,
    selectedLayer,
    updateLayer,
    removeLayer,
    addText: () => addLayer(newTextLayer()),
    addIcon: (icon: string, color: string) =>
      addLayer(newIconLayer(icon, color)),
    addShape: (shapeId: string, color: string) =>
      addLayer(newShapeLayer(shapeId, color)),
    addLogo: () => (logoUrl ? addLayer(newLogoLayer(logoUrl)) : null),
    applyTemplate: (compositionId: CompositionId) => {
      const nextLayers = buildDesignedCopyLayers({
        copyText: variation.copyText || copyText,
        format: variation.format,
        styleId: variation.visualStyle ?? styleId ?? "adaptive",
        title: projectTitle,
        logoUrl,
        compositionId,
        brandColors,
      });
      onChange({ ...variation, compositionId, layers: nextLayers });
      toast.success("הטמפלייט הוחל על השכבות");
    },
    applyColor: (color: string) => {
      if (!selectedLayer) {
        return;
      }
      updateLayer(
        selectedLayer.id,
        selectedLayer.type === "shape" && !isIconLayer(selectedLayer)
          ? { fill: color, color }
          : { color },
      );
    },
    applyShadow: (layerId: string, patch: ShadowPatch) => {
      const layer = layers.find((item) => item.id === layerId);
      if (!layer) {
        return;
      }
      updateLayer(
        layerId,
        withLayerShadow({ ...inferLayerShadow(layer), ...patch }),
      );
    },
    removeAllText: () => {
      onChange({
        ...variation,
        layers: layers.filter(
          (layer) => layer.type === "background" || layer.type === "image",
        ),
      });
      setSelectedLayerId(() => null);
    },
  };
}

export type LayerActions = ReturnType<typeof useLayerActions>;
