import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  Layers2,
  Loader2,
  Save,
  ScanSearch,
  Type,
  WandSparkles,
} from "lucide-react";

import type { LayerEditor, LayerEditorProps } from "./CreativeLayerEditor";

/** Back, regenerate and expand actions, plus fit / add text / save / done while editing. */
export function LayerEditorToolbar({
  props,
  editor,
}: {
  props: LayerEditorProps;
  editor: LayerEditor;
}) {
  const { onBack, onRegenerate, regenerating, onExpandStyle } = props;
  const { expandStyleCount, onSave, saving } = props;
  const { isEditing, setEditing, fitting, fitToImage, addTextLayer } = editor;

  return (
    <div className="flex items-center justify-between border-b px-4 py-2">
      <div className="flex items-center gap-2">
        {onBack && (
          <Button size="sm" variant="ghost" className="gap-1" onClick={onBack}>
            <ArrowRight className="h-3.5 w-3.5" />
            חזרה לגריד
          </Button>
        )}
        <span className="text-xs text-muted-foreground">
          {isEditing
            ? "מצב עריכה — הקלד על השכבה, גרור, ושלוט בהצללה"
            : "לחץ פעמיים על הקריאייטיב או על עריכה כדי לערוך שכבות"}
        </span>
      </div>
      <div className="flex items-center gap-2">
        {onRegenerate && (
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={onRegenerate}
            disabled={regenerating}
          >
            {regenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <WandSparkles className="h-3.5 w-3.5" />
            )}
            ג׳נרט מחדש
          </Button>
        )}
        {onExpandStyle && (
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={onExpandStyle}
            disabled={regenerating || !expandStyleCount}
          >
            <Layers2 className="h-3.5 w-3.5" />
            עוד בסגנון הזה
            {!!expandStyleCount && (
              <span className="text-[10px] text-muted-foreground">
                {expandStyleCount}
              </span>
            )}
          </Button>
        )}
        {isEditing && (
          <>
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() => void fitToImage()}
              disabled={fitting}
            >
              {fitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ScanSearch className="h-3.5 w-3.5" />
              )}
              התאם לתמונה
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={addTextLayer}
            >
              <Type className="h-3.5 w-3.5" />
              שכבת טקסט
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={onSave}
              disabled={saving}
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              שמור גרסה
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
              סיום עריכה
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
