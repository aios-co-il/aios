import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";

import { CreativeLibraryPanel } from "../CreativeLibraryPanel";
import type { LayerEditor, LayerEditorProps } from "./CreativeLayerEditor";
import { LayersList } from "./LayersList";
import { SelectedLayerSettings } from "./SelectedLayerSettings";

/** The side panel while editing: the library tab, or the layer list and the selected layer's settings. */
export function LayerEditorPanel({
  props,
  editor,
}: {
  props: LayerEditorProps;
  editor: LayerEditor;
}) {
  const { variation, brandColors, logoUrl } = props;
  const { panelTab, setPanelTab } = editor;

  return (
    <aside
      className="absolute inset-y-0 left-0 z-20 flex w-[360px] max-w-[90vw] flex-col border-r bg-background shadow-xl"
      dir="rtl"
    >
      <div className="border-b px-4 py-3">
        <div className="text-sm font-semibold">עריכת קריאייטיב</div>
        <p className="text-[11px] text-muted-foreground">
          ספרייה, טמפלייטים ושכבות — בלי לצייר אותיות בתמונה
        </p>
        <div className="mt-3 grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
          <Button
            size="sm"
            variant={panelTab === "library" ? "secondary" : "ghost"}
            className="h-8"
            onClick={() => setPanelTab("library")}
          >
            ספרייה
          </Button>
          <Button
            size="sm"
            variant={panelTab === "layers" ? "secondary" : "ghost"}
            className="h-8"
            onClick={() => setPanelTab("layers")}
          >
            שכבות
          </Button>
        </div>
      </div>
      <ScrollArea className="flex-1">
        <div className="space-y-4 p-4">
          {panelTab === "library" && (
            <CreativeLibraryPanel
              brandColors={brandColors}
              logoUrl={logoUrl}
              currentCompositionId={variation.compositionId}
              onAddIcon={editor.addIconLayer}
              onAddShape={editor.addShapeLayer}
              onAddLogo={logoUrl ? editor.addLogoLayer : undefined}
              onApplyColor={editor.applyColor}
              onApplyTemplate={editor.applyTemplate}
            />
          )}
          {panelTab === "layers" && (
            <>
              <LayersList editor={editor} />
              <SelectedLayerSettings editor={editor} />
            </>
          )}
        </div>
      </ScrollArea>
    </aside>
  );
}
