import { Trash2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { overlayBoxDir } from "../rtlText";
import type { CreativeLayer } from "../types";
import { CanvasLayerContent } from "./CanvasLayerContent";
import { canvasLayerStyle } from "./canvasLayerStyle";
import type { LayerEditor } from "./CreativeLayerEditor";

/** One overlay layer on the canvas: drag to move, a delete button and a resize handle when selected. */
export function CanvasLayer({
  layer,
  editor,
}: {
  layer: CreativeLayer;
  editor: LayerEditor;
}) {
  const { isEditing, selectedLayerId, setSelectedLayerId } = editor;
  const { beginDrag, removeLayer } = editor;

  return (
    <div
      className={cn(
        "absolute",
        isEditing && "cursor-move",
        !isEditing && "pointer-events-none",
        isEditing && selectedLayerId === layer.id && "ring-2 ring-pink-400/40",
      )}
      style={canvasLayerStyle(layer)}
      dir={layer.type === "text" ? overlayBoxDir : undefined}
      onMouseDown={(event) => {
        if (!isEditing) {
          return;
        }
        beginDrag(event, layer, "move");
      }}
      onClick={(event) => {
        if (!isEditing) {
          return;
        }
        event.stopPropagation();
        setSelectedLayerId(() => layer.id);
      }}
    >
      {isEditing && selectedLayerId === layer.id && (
        <button
          type="button"
          className="absolute -top-2 -left-2 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-white bg-destructive text-white shadow"
          onMouseDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            removeLayer(layer.id);
          }}
          aria-label="מחק שכבה"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      )}
      <CanvasLayerContent layer={layer} editor={editor} />
      {isEditing && selectedLayerId === layer.id && (
        <span
          className="absolute -bottom-1 -left-1 h-3 w-3 cursor-se-resize rounded-full border border-white bg-pink-500"
          onMouseDown={(event) => beginDrag(event, layer, "resize-se")}
        />
      )}
    </div>
  );
}
