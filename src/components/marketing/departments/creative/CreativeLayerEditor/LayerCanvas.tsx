import { useMemo } from "react";

import { cn } from "@/lib/utils";
import { CreativeImage } from "../CreativeImage";
import type { CreativeVariation } from "../types";
import { aspectRatioClass } from "../utils";
import { CanvasLayer } from "./CanvasLayer";
import type { LayerEditor } from "./CreativeLayerEditor";

/** The creative image with its overlay layers; double-click enters edit mode. */
export function LayerCanvas({
  variation,
  editor,
}: {
  variation: CreativeVariation;
  editor: LayerEditor;
}) {
  const { isEditing, setEditing, setSelectedLayerId, canvasRef } = editor;
  const canvasClass = useMemo(
    () => aspectRatioClass(variation.format),
    [variation.format],
  );

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-6">
      <div
        className={cn(
          "relative w-full max-w-3xl overflow-hidden rounded-2xl border bg-muted shadow-xl",
          !isEditing && "cursor-default",
          canvasClass,
        )}
        onClick={() => {
          if (isEditing) {
            setSelectedLayerId(() => null);
          }
        }}
        onDoubleClick={() => {
          if (!isEditing) {
            setEditing(true);
          }
        }}
      >
        <div ref={canvasRef} className="absolute inset-0">
          <CreativeImage
            src={variation.imageUrl}
            alt={variation.name}
            className="absolute inset-0 h-full w-full object-cover"
          />
          {editor.overlayLayers.map((layer) => (
            <CanvasLayer key={layer.id} layer={layer} editor={editor} />
          ))}
          {!isEditing && (
            <div className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/55 px-2.5 py-1 text-[10px] text-white">
              לחץ לעריכה
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
