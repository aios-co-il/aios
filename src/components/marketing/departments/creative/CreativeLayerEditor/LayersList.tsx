import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { Move, Trash2, Type } from "lucide-react";

import { layerLabel } from "../layerMarks";
import type { LayerEditor } from "./CreativeLayerEditor";

/** The layer list: select or delete each overlay layer, add text, or clear all text. */
export function LayersList({ editor }: { editor: LayerEditor }) {
  const { overlayLayers, selectedLayerId, setSelectedLayerId } = editor;
  const { removeLayer, addTextLayer, removeAllText } = editor;

  return (
    <>
      <Label className="text-[11px] text-muted-foreground">שכבות</Label>
      <button
        type="button"
        className="flex w-full items-center gap-2 rounded-lg border bg-muted/40 px-2 py-2 text-right text-xs"
        disabled
      >
        <Move className="h-3.5 w-3.5" />
        רקע (תמונה)
      </button>
      {overlayLayers.map((layer, index) => (
        <div key={layer.id} className="flex items-stretch gap-1">
          <button
            type="button"
            onClick={() => setSelectedLayerId(() => layer.id)}
            className={cn(
              "min-w-0 flex-1 rounded-lg border px-2 py-2 text-right text-xs transition-colors",
              selectedLayerId === layer.id
                ? "border-pink-400 bg-pink-50 dark:bg-pink-950/20"
                : "hover:bg-muted/50",
            )}
          >
            <div className="font-semibold">{layerLabel(layer, index)}</div>
            <div className="mt-0.5 line-clamp-2 text-[10px] text-muted-foreground">
              {layer.type === "image"
                ? "מורכב מהקובץ שהועלה"
                : layer.text || (layer.type === "shape" ? "רקע לקופי" : "ריק")}
            </div>
          </button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="h-auto shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => removeLayer(layer.id)}
            aria-label={`מחק שכבה ${index + 1}`}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ))}
      <div className="grid grid-cols-2 gap-2">
        <Button
          size="sm"
          variant="outline"
          className="gap-1.5"
          onClick={addTextLayer}
        >
          <Type className="h-3.5 w-3.5" />
          הוסף
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="gap-1.5 text-destructive"
          onClick={removeAllText}
          disabled={overlayLayers.length === 0}
        >
          <Trash2 className="h-3.5 w-3.5" />
          מחק הכל
        </Button>
      </div>
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        השכבות הן העיצוב — פלטה + כותרת + CTA כמו בפוטושופ. טקסט משובש בתוך
        התמונה עצמה דורש ג׳נרט מחדש.
      </p>
    </>
  );
}
