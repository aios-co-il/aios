import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";

import {
  EDITOR_FONT_WEIGHTS,
  safeFontWeight,
  safeSelectValue,
} from "../layerEditorGuards";
import type { CreativeLayer } from "../types";
import type { LayerEditor } from "./CreativeLayerEditor";

const FONT_OPTIONS = [
  "Suez One",
  "Heebo",
  "Rubik",
  "Assistant",
  "Arial",
  "Georgia",
];

/** Font family, size and weight of the selected text layer. */
export function TextFontSettings({
  selectedLayer,
  editor,
}: {
  selectedLayer: CreativeLayer;
  editor: LayerEditor;
}) {
  const { updateLayer } = editor;

  return (
    <>
      <div>
        <Label>פונט</Label>
        <Select
          value={safeSelectValue(
            selectedLayer.fontFamily,
            FONT_OPTIONS,
            "Rubik",
          )}
          onValueChange={(value) =>
            updateLayer(selectedLayer.id, { fontFamily: value })
          }
        >
          <SelectTrigger className="mt-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FONT_OPTIONS.map((font) => (
              <SelectItem key={font} value={font}>
                {font}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label>גודל ({selectedLayer.fontSize ?? 24}px)</Label>
        <Slider
          className="mt-3"
          min={12}
          max={120}
          step={1}
          value={[selectedLayer.fontSize ?? 24]}
          onValueChange={([value]) =>
            updateLayer(selectedLayer.id, { fontSize: value })
          }
        />
      </div>
      <div>
        <Label>משקל</Label>
        <Select
          value={safeFontWeight(selectedLayer.fontWeight)}
          onValueChange={(value) =>
            updateLayer(selectedLayer.id, { fontWeight: value })
          }
        >
          <SelectTrigger className="mt-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {EDITOR_FONT_WEIGHTS.map((weight) => (
              <SelectItem key={weight} value={weight}>
                {weight === "400"
                  ? "רגיל"
                  : weight === "600"
                    ? "מודגש"
                    : weight === "700"
                      ? "כהה"
                      : weight === "800"
                        ? "תצוגה"
                        : "שחור"}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}
