import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";

import { safeHexColor } from "../layerEditorGuards";
import type { CreativeLayer, LayerShadowStyle } from "../types";
import type { LayerEditor } from "./CreativeLayerEditor";

/** Shadow style, depth, blur and colour of a text layer. */
export function TextShadowSettings({
  selectedLayer,
  editor,
}: {
  selectedLayer: CreativeLayer;
  editor: LayerEditor;
}) {
  const { selectedShadow, applyShadow } = editor;
  if (!selectedShadow) {
    return null;
  }

  return (
    <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
      <Label>הצללה</Label>
      <Select
        value={selectedShadow.shadowStyle}
        onValueChange={(value: LayerShadowStyle) =>
          applyShadow(selectedLayer.id, {
            shadowStyle: value,
            shadowDepth:
              value === "none" ? 0 : Math.max(selectedShadow.shadowDepth, 4),
          })
        }
      >
        <SelectTrigger className="mt-1">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">בלי הצללה</SelectItem>
          <SelectItem value="soft">רכה</SelectItem>
          <SelectItem value="extrude">תלת־ממד / עומק</SelectItem>
          <SelectItem value="halo">הילה / קו מתאר</SelectItem>
        </SelectContent>
      </Select>
      {selectedShadow.shadowStyle !== "none" && (
        <>
          <div>
            <Label>עומק ({selectedShadow.shadowDepth})</Label>
            <Slider
              className="mt-3"
              min={1}
              max={24}
              step={1}
              value={[selectedShadow.shadowDepth]}
              onValueChange={([value]) =>
                applyShadow(selectedLayer.id, {
                  shadowDepth: value,
                })
              }
            />
          </div>
          <div>
            <Label>טשטוש ({selectedShadow.shadowBlur}px)</Label>
            <Slider
              className="mt-3"
              min={0}
              max={40}
              step={1}
              value={[selectedShadow.shadowBlur]}
              onValueChange={([value]) =>
                applyShadow(selectedLayer.id, {
                  shadowBlur: value,
                })
              }
            />
          </div>
          <div>
            <Label>צבע הצללה</Label>
            <Input
              className="mt-1 h-9"
              type="color"
              value={safeHexColor(selectedShadow.shadowColor, "#0f172a")}
              onChange={(event) =>
                applyShadow(selectedLayer.id, {
                  shadowColor: event.target.value,
                })
              }
            />
          </div>
        </>
      )}
    </div>
  );
}
