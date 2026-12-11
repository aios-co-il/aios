import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { CREATIVE_ICON_IDS } from "../iconLibrary";
import { safeSelectValue } from "../layerEditorGuards";
import { isIconLayer } from "../layerMarks";
import type { LayerEditor } from "./CreativeLayerEditor";
import { TextLayerSettings } from "./TextLayerSettings";

/** Settings for the selected layer: swap an icon, remove a logo, or style a text layer. */
export function SelectedLayerSettings({ editor }: { editor: LayerEditor }) {
  const { selectedLayer, updateLayer, removeSelectedLayer } = editor;

  return (
    <>
      {selectedLayer && isIconLayer(selectedLayer) && (
        <div className="space-y-3 border-t pt-4">
          <Label>אייקון — אובייקט נפרד, אפשר להחליף</Label>
          <Select
            value={safeSelectValue(
              selectedLayer.icon,
              CREATIVE_ICON_IDS,
              "badge-check",
            )}
            onValueChange={(value) =>
              updateLayer(selectedLayer.id, { icon: value })
            }
          >
            <SelectTrigger className="mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CREATIVE_ICON_IDS.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-[11px] text-muted-foreground">
            האייקון לא חלק מהתמונה — מחליפים בלי לג׳נרט מחדש.
          </p>
        </div>
      )}

      {selectedLayer?.type === "image" && (
        <div className="space-y-3 border-t pt-4">
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            שכבת לוגו — מורכבת מהקובץ המקורי. אפשר לגרור ולשנות גודל, בלי לצייר
            מחדש.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="w-full text-destructive"
            onClick={removeSelectedLayer}
          >
            מחק שכבת לוגו
          </Button>
        </div>
      )}

      {selectedLayer?.type === "text" && (
        <TextLayerSettings selectedLayer={selectedLayer} editor={editor} />
      )}
    </>
  );
}
