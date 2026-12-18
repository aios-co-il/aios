/** Stand-ins for the field placer's PDF viewer, page thumbnails and fill-field settings. */
import { forwardRef, useEffect } from "react";
import type { DocumentField } from "../signatureFieldTypes";

/** The page box every test measures against, in client pixels. */
export const BOX = { left: 100, top: 50, width: 400, height: 600 };

/** What the stubs report: the document's page count and the last viewer height. */
export const viewer = { pages: 3, height: 0 };

type ViewerProps = {
  page?: number;
  className?: string;
  onHeightChange?: (height: number) => void;
  onNumPagesChange?: (numPages: number) => void;
  onPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerUp?: (e: React.PointerEvent<HTMLDivElement>) => void;
  children?: React.ReactNode;
};

/** The viewer: a fixed-size page box that reports `viewer.pages` and can report a new height. */
export const ViewerStub = forwardRef<HTMLDivElement, ViewerProps>(
  function ViewerStub(props, ref) {
    const { onNumPagesChange } = props;
    // Like the PDF loader: reports the page count once, when the document loads.
    useEffect(() => {
      onNumPagesChange?.(viewer.pages);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return (
      <div>
        <button
          type="button"
          data-testid="viewer-pages"
          onClick={() => props.onNumPagesChange?.(viewer.pages)}
        />
        <button
          type="button"
          data-testid="viewer-height"
          onClick={() => props.onHeightChange?.(viewer.height)}
        />
        <div
          ref={ref}
          data-testid="viewer"
          data-page={props.page}
          className={props.className}
          onPointerDown={props.onPointerDown}
          onPointerUp={props.onPointerUp}
        >
          {props.children}
        </div>
      </div>
    );
  },
);

/** The thumbnails: one button per page with its field count. */
export function ThumbsStub(props: {
  currentPage: number;
  onPageChange: (page: number) => void;
  fieldCountsByPage?: Record<number, number>;
}) {
  return (
    <div data-testid="thumbs" data-current={props.currentPage}>
      {Array.from({ length: viewer.pages + 2 }, (_, i) => i).map((p) => (
        <button
          key={p}
          type="button"
          data-testid={`thumb-${p}`}
          onClick={() => props.onPageChange(p)}
        >
          {p}:{props.fieldCountsByPage?.[p] ?? 0}
        </button>
      ))}
    </div>
  );
}

/** The fill-field settings: one button that patches the field's label and autofill. */
export function FillSettingsStub(props: {
  field: DocumentField;
  onChange: (patch: Partial<DocumentField>) => void;
}) {
  return (
    <button
      type="button"
      data-testid="fill-settings"
      onClick={() =>
        props.onChange({
          label: `${props.field.label}+`,
          autofill: props.field.autofill === "none" ? "full_name" : "none",
        })
      }
    >
      {props.field.type}
    </button>
  );
}
