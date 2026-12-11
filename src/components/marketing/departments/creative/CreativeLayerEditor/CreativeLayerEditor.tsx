import { useRef, useState } from "react";

import { inferLayerShadow } from "../layerShadow";
import type {
  CreativeLayer,
  CreativeVariation,
  CreativeVisualStyleId,
} from "../types";
import { LayerCanvas } from "./LayerCanvas";
import { LayerEditorPanel } from "./LayerEditorPanel";
import { LayerEditorToolbar } from "./LayerEditorToolbar";
import { useDeleteKey } from "./useDeleteKey";
import { useFitToImage } from "./useFitToImage";
import { useLayerActions } from "./useLayerActions";
import { type DragMode, useLayerDrag } from "./useLayerDrag";
import { useLayerSelection } from "./useLayerSelection";

export interface LayerEditorProps {
  variation: CreativeVariation;
  onChange: (next: CreativeVariation) => void;
  onSave: () => Promise<void>;
  saving?: boolean;
  editing?: boolean;
  onEditingChange?: (editing: boolean) => void;
  onRegenerate?: () => void;
  regenerating?: boolean;
  onExpandStyle?: () => void;
  expandStyleCount?: number;
  onBack?: () => void;
  brandColors?: Array<string>;
  logoUrl?: string;
  copyText?: string;
  projectTitle?: string;
  styleId?: CreativeVisualStyleId;
}

export type PanelTab = "layers" | "library";

/** Photoshop-style editor for a creative's live layers over its image. */
export function CreativeLayerEditor(props: LayerEditorProps) {
  const editor = useLayerEditor(props);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col bg-muted/10">
      <LayerEditorToolbar props={props} editor={editor} />
      <LayerCanvas variation={props.variation} editor={editor} />
      {editor.isEditing && <LayerEditorPanel props={props} editor={editor} />}
    </div>
  );
}

/** The editor's state and actions, shared by the toolbar, canvas and side panel. */
function useLayerEditor(props: LayerEditorProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [panelTab, setPanelTab] = useState<PanelTab>("library");
  const selection = useLayerSelection(
    props.variation,
    props.editing,
    props.onEditingChange,
  );
  const { selectedLayerId, setSelectedLayerId, isEditing } = selection;
  const actions = useLayerActions(props, selectedLayerId, setSelectedLayerId);
  const fit = useFitToImage(props.variation, props.onChange);
  const dragRef = useLayerDrag(canvasRef, actions.updateLayer);
  useDeleteKey(isEditing, selectedLayerId, actions.removeLayer);

  /** Select a layer the editor just added and show it in the layers tab. */
  function showAdded(layerId: string | null) {
    if (layerId) {
      setSelectedLayerId(() => layerId);
      setPanelTab("layers");
    }
  }

  return {
    ...selection,
    ...actions,
    ...fit,
    canvasRef,
    panelTab,
    setPanelTab,
    selectedShadow:
      actions.selectedLayer?.type === "text"
        ? inferLayerShadow(actions.selectedLayer)
        : null,
    overlayLayers: actions.layers.filter(
      (layer) => layer.type !== "background",
    ),
    addTextLayer: () => {
      showAdded(actions.addText());
      selection.setEditing(true);
    },
    addIconLayer: (icon: string, color: string) =>
      showAdded(actions.addIcon(icon, color)),
    addShapeLayer: (shapeId: string, color: string) =>
      showAdded(actions.addShape(shapeId, color)),
    addLogoLayer: () => showAdded(actions.addLogo()),
    removeSelectedLayer: () => {
      if (selectedLayerId) {
        actions.removeLayer(selectedLayerId);
      }
    },
    beginDrag: (
      event: React.MouseEvent,
      layer: CreativeLayer,
      mode: DragMode,
    ) => {
      if (!isEditing) {
        return;
      }
      event.stopPropagation();
      setSelectedLayerId(() => layer.id);
      dragRef.current = {
        mode,
        layerId: layer.id,
        startX: event.clientX,
        startY: event.clientY,
        origin: { ...layer },
      };
    },
  };
}

export type LayerEditor = ReturnType<typeof useLayerEditor>;
