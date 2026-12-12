import { X } from "lucide-react";
import { isFieldRequired } from "@/lib/signatureFieldGuide";
import {
  type DocumentField,
  getFieldFontSizePx,
  getFieldPlacerLabel,
  isSignatureFieldType,
} from "../signatureFieldTypes";

/** A placed field on the page: drag it, resize it by its corner, or remove it. */
export function PlacedFieldBox(props: {
  field: DocumentField;
  color: string;
  containerHeight: number;
  isSelected: boolean;
  isHovered: boolean;
  onDragStart: (e: React.PointerEvent, fieldId: string) => void;
  onResizeStart: (e: React.PointerEvent, fieldId: string) => void;
  onHoverStart: (fieldId: string) => void;
  onHoverEnd: (fieldId: string) => void;
  onRemove: (fieldId: string) => void;
}) {
  const { field: f, color, isSelected, isHovered } = props;
  const fontSize = getFieldFontSizePx(f.position, props.containerHeight);
  const showResize = isSelected || isHovered;
  return (
    <div
      data-sig-field={f.id}
      className={`absolute border-2 rounded flex items-center justify-center font-medium group z-10 cursor-move touch-none ${
        isSelected
          ? "ring-2 ring-offset-1"
          : isHovered
            ? "ring-1 ring-offset-1"
            : ""
      }`}
      style={{
        left: `${f.position.x}%`,
        top: `${f.position.y}%`,
        width: `${f.position.width}%`,
        height: `${f.position.height}%`,
        borderColor: color,
        backgroundColor: `${color}44`,
        boxShadow: isSelected ? `0 0 0 2px ${color}` : undefined,
        zIndex: isSelected || isHovered ? 20 : 10,
      }}
      onPointerDown={(e) => props.onDragStart(e, f.id)}
      onPointerEnter={() => props.onHoverStart(f.id)}
      onPointerLeave={() => props.onHoverEnd(f.id)}
    >
      <span
        style={{ color, fontSize }}
        className="pointer-events-none font-semibold px-1 truncate leading-tight"
      >
        {isSignatureFieldType(f.type) ? "✍ " : ""}
        {getFieldPlacerLabel(f.type)}
        {isFieldRequired(f) ? " *" : ""}
      </span>

      {showResize && (
        <div
          data-resize-handle
          role="button"
          aria-label="שינוי גודל"
          className="absolute -bottom-2 -right-2 w-6 h-6 bg-white border-2 rounded-full cursor-se-resize z-40 shadow-md hover:scale-110 transition-transform"
          style={{ borderColor: color }}
          onPointerDown={(e) => props.onResizeStart(e, f.id)}
        />
      )}

      <button
        type="button"
        className="absolute -top-2 -left-2 bg-destructive text-destructive-foreground rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity z-40"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          props.onRemove(f.id);
        }}
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}
