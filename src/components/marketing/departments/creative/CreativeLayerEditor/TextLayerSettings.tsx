import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import { safeHexColor } from "../layerEditorGuards";
import { hebrewTextDir, hebrewTextStyle } from "../rtlText";
import type { CreativeLayer } from "../types";
import type { LayerEditor } from "./CreativeLayerEditor";
import { TextFontSettings } from "./TextFontSettings";
import { TextShadowSettings } from "./TextShadowSettings";

/** Text, font, size, weight, colour, alignment and shadow of the selected text layer. */
export function TextLayerSettings({
  selectedLayer,
  editor,
}: {
  selectedLayer: CreativeLayer;
  editor: LayerEditor;
}) {
  const { updateLayer, removeSelectedLayer } = editor;

  return (
    <div className="space-y-3 border-t pt-4">
      <div>
        <Label>הטקסט עצמו</Label>
        <Textarea
          className="mt-1 min-h-24 text-sm"
          dir={hebrewTextDir}
          value={selectedLayer.text ?? ""}
          onChange={(event) =>
            updateLayer(selectedLayer.id, {
              text: event.target.value,
            })
          }
          placeholder="כתוב כאן את הכותרת, ההצעה או ה-CTA"
          style={hebrewTextStyle(selectedLayer.textAlign)}
        />
        <p className="mt-1 text-[11px] text-muted-foreground">
          אפשר גם להקליד ישירות על השכבה בקנבס.
        </p>
      </div>
      <TextFontSettings selectedLayer={selectedLayer} editor={editor} />
      <div>
        <Label>צבע</Label>
        <Input
          className="mt-1 h-9"
          type="color"
          value={safeHexColor(selectedLayer.color, "#ffffff")}
          onChange={(event) =>
            updateLayer(selectedLayer.id, {
              color: event.target.value,
            })
          }
        />
      </div>
      <div>
        <Label>יישור</Label>
        <Select
          value={selectedLayer.textAlign ?? "right"}
          onValueChange={(value: "right" | "center" | "left") =>
            updateLayer(selectedLayer.id, { textAlign: value })
          }
        >
          <SelectTrigger className="mt-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="right">ימין</SelectItem>
            <SelectItem value="center">מרכז</SelectItem>
            <SelectItem value="left">שמאל</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <TextShadowSettings selectedLayer={selectedLayer} editor={editor} />
      <Button
        variant="outline"
        size="sm"
        className="w-full text-destructive"
        onClick={removeSelectedLayer}
      >
        מחק שכבת טקסט
      </Button>
    </div>
  );
}
