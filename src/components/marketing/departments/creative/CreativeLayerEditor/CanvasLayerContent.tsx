import { CreativeImage } from "../CreativeImage";
import { OfferIconMark, isIconLayer } from "../layerMarks";
import { hebrewTextDir, hebrewTextStyle } from "../rtlText";
import type { CreativeLayer } from "../types";
import type { LayerEditor } from "./CreativeLayerEditor";

/** What a layer shows: the image, the icon, its text, or a textarea when selected for typing. */
export function CanvasLayerContent({
  layer,
  editor,
}: {
  layer: CreativeLayer;
  editor: LayerEditor;
}) {
  const { isEditing, selectedLayerId, updateLayer } = editor;

  return layer.type === "image" && layer.src ? (
    <CreativeImage
      src={layer.src}
      alt={layer.role === "logo" ? "לוגו" : "שכבת תמונה"}
      className="h-full w-full object-contain"
    />
  ) : isIconLayer(layer) ? (
    <span
      className="flex h-full w-full items-center justify-center rounded-full border-2"
      style={{
        borderColor: layer.color || layer.fill || "#dc2626",
      }}
    >
      <OfferIconMark
        name={layer.icon}
        color={layer.color || layer.fill}
        className="h-[62%] w-[62%]"
      />
    </span>
  ) : layer.type === "text" && isEditing && selectedLayerId === layer.id ? (
    <textarea
      className="h-full w-full resize-none bg-transparent px-1 outline-none"
      dir={hebrewTextDir}
      value={layer.text ?? ""}
      onChange={(event) => updateLayer(layer.id, { text: event.target.value })}
      onMouseDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      style={{
        color: "inherit",
        fontFamily: "inherit",
        fontSize: "inherit",
        fontWeight: "inherit",
        letterSpacing: "inherit",
        lineHeight: "inherit",
        textShadow: "inherit",
        ...hebrewTextStyle(layer.textAlign),
      }}
    />
  ) : layer.type === "text" ? (
    <span
      dir={hebrewTextDir}
      className="block w-full overflow-hidden whitespace-pre-wrap break-words px-1"
      style={hebrewTextStyle(layer.textAlign)}
    >
      {layer.text}
    </span>
  ) : null;
}
