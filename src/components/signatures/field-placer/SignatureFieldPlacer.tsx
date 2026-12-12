import { useState, useRef } from "react";
import { type DocumentField } from "../signatureFieldTypes";
import { SignatureDocumentViewer } from "../SignatureDocumentViewer";
import { SignaturePageNavigation } from "../SignaturePageNavigation";
import type { SignatureMediaKind } from "../signatureDocumentMedia";
import { detectMediaKind } from "../signatureDocumentMedia";
import { getRecipientColor } from "./fieldGeometry";
import { FieldPalette, type RecipientInfo } from "./FieldPalette";
import { PlacedFieldBox } from "./PlacedFieldBox";
import { PlacedFieldChips } from "./PlacedFieldChips";
import { PlacerStatusBar } from "./PlacerStatusBar";
import { useFieldDrag } from "./useFieldDrag";
import { useFieldEditing } from "./useFieldEditing";
import { usePlacerPages } from "./usePlacerPages";
import { usePlacerPointer } from "./usePlacerPointer";

interface SignatureFieldPlacerProps {
  fileUrl: string;
  mediaKind?: SignatureMediaKind | null;
  forcePdf?: boolean;
  recipients: Array<RecipientInfo>;
  fields: Array<DocumentField>;
  onFieldsChange: (fields: Array<DocumentField>) => void;
  fullScreen?: boolean;
}

/** Lets the sender place, move and resize signature and fill fields on each page of a document. */
export default function SignatureFieldPlacer(props: SignatureFieldPlacerProps) {
  const { fileUrl, mediaKind, forcePdf, recipients, fields } = props;
  const { onFieldsChange, fullScreen } = props;
  const containerRef = useRef<HTMLDivElement>(null);
  const pageTopRef = useRef<HTMLDivElement>(null);
  const fieldsRef = useRef(fields);
  fieldsRef.current = fields;

  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [hoveredFieldId, setHoveredFieldId] = useState<string | null>(null);
  const pages = usePlacerPages({
    fields,
    fileUrl,
    fullScreen,
    containerRef,
    pageTopRef,
    clearSelection: () => setSelectedFieldId(null),
  });
  const { currentPage, goToPage } = pages;

  const shared = {
    containerRef,
    fieldsRef,
    onFieldsChange,
    setSelectedFieldId,
  };
  const placing = usePlacerPointer({ ...shared, currentPage });
  const { selectedType, isPlacing } = placing;
  const { startDrag, startResize } = useFieldDrag(shared);
  const isPdf = forcePdf || detectMediaKind(fileUrl, mediaKind) === "pdf";

  function colorOf(recipientIndex = 0) {
    return (
      recipients.find((r) => r.index === recipientIndex)?.color ??
      getRecipientColor(recipientIndex)
    );
  }

  const edits = useFieldEditing({ ...shared, selectedFieldId, ...pages });

  return (
    <div className={`flex flex-col gap-3 ${fullScreen ? "min-h-full" : ""}`}>
      <PlacerStatusBar
        placingType={selectedType}
        currentPage={currentPage}
        numPages={pages.numPages}
        onPageChange={goToPage}
      />

      <div className={`flex gap-3 items-start`}>
        {/* Right sidebar (RTL: first = right): fields + page thumbs */}
        <FieldPalette
          selectedType={selectedType}
          onToggleType={placing.toggleType}
          recipients={recipients}
          selectedRecipient={placing.selectedRecipient}
          onSelectRecipient={placing.setSelectedRecipient}
          thumbnails={
            isPdf
              ? {
                  fileUrl,
                  currentPage,
                  onPageChange: goToPage,
                  fieldCountsByPage: pages.fieldCountsByPage,
                }
              : null
          }
        />

        {/* Center: active page */}
        <div ref={pageTopRef} className="flex-1 min-w-0 space-y-3 scroll-mt-3">
          <PlacedFieldChips
            fields={fields}
            selectedFieldId={selectedFieldId}
            colorOf={colorOf}
            onSelect={edits.selectField}
            onRemove={edits.removeField}
            onNudge={edits.nudgeField}
            onToggleRequired={edits.toggleRequired}
            onUpdate={edits.updateField}
          />

          <SignatureDocumentViewer
            ref={containerRef}
            fileUrl={fileUrl}
            mediaKind={mediaKind}
            forcePdf={forcePdf}
            page={currentPage}
            onNumPagesChange={pages.onNumPagesChange}
            onHeightChange={pages.setContainerHeight}
            onPointerDown={placing.onPagePointerDown}
            onPointerUp={placing.onPagePointerUp}
            className={`border-2 border-dashed border-border rounded-lg bg-white select-none touch-none ${
              isPlacing ? "cursor-crosshair" : ""
            }`}
          >
            {pages.pageFields.map((f) => (
              <PlacedFieldBox
                key={f.id}
                field={f}
                color={colorOf(f.recipient_index)}
                containerHeight={pages.containerHeight}
                isSelected={selectedFieldId === f.id}
                isHovered={hoveredFieldId === f.id}
                onDragStart={startDrag}
                onResizeStart={startResize}
                onHoverStart={setHoveredFieldId}
                onHoverEnd={(id) =>
                  setHoveredFieldId((cur) => (cur === id ? null : cur))
                }
                onRemove={edits.removeField}
              />
            ))}
          </SignatureDocumentViewer>
          <SignaturePageNavigation
            page={currentPage}
            count={pages.numPages}
            onChange={goToPage}
          />
        </div>
      </div>
    </div>
  );
}
