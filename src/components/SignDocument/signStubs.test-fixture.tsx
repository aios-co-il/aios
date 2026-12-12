/** Stand-ins for the signing page's viewer, page navigation, canvas, date field and dialog. */
import { useEffect, type ReactNode } from "react";
import { state } from "./signWorld.test-fixture";

type Kids = { children?: ReactNode };

/** The document viewer: shows its props, reports pages and height once, renders the overlays. */
export function ViewerStub(
  props: Kids & {
    fileUrl: string;
    mediaKind: unknown;
    forcePdf?: boolean;
    page: number;
    className?: string;
    onNumPagesChange: (n: number) => void;
    onHeightChange: (h: number) => void;
  },
) {
  const { onNumPagesChange, onHeightChange } = props;
  useEffect(() => {
    onNumPagesChange(state.world.numPages);
    onHeightChange(state.world.height);
    // Once on mount, like the PDF loader.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const shown = {
    fileUrl: props.fileUrl,
    mediaKind: props.mediaKind,
    forcePdf: props.forcePdf,
    page: props.page,
    className: props.className,
  };
  return (
    <div data-testid="viewer" data-props={JSON.stringify(shown)}>
      {props.children}
    </div>
  );
}

/** Page navigation: previous, next and an out-of-range jump. */
export function PageNavStub(props: {
  page: number;
  count: number;
  onChange: (p: number) => void;
}) {
  return (
    <div data-testid="page-nav" data-page={props.page} data-count={props.count}>
      <button
        type="button"
        data-testid="page-prev"
        onClick={() => props.onChange(props.page - 1)}
      />
      <button
        type="button"
        data-testid="page-next"
        onClick={() => props.onChange(props.page + 1)}
      />
      <button
        type="button"
        data-testid="page-jump"
        onClick={() => props.onChange(99)}
      />
    </div>
  );
}

/** The drawing pad: "draw" adds a stroke to the value. */
export function CanvasStub(props: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div data-testid="canvas" data-value={props.value}>
      <button
        type="button"
        data-testid="canvas-draw"
        onClick={() =>
          props.onChange(`data:image/png;base64,S${props.value.length}`)
        }
      />
    </div>
  );
}

/** The date field: shows its props; "set" picks a day, "commit" closes the picker. */
export function DateFieldStub(props: {
  value: string;
  onChange: (v: string) => void;
  onCommit?: () => void;
  label: string;
  required?: boolean;
  fontSize?: number;
  className?: string;
}) {
  const { onChange, onCommit, ...shown } = props;
  return (
    <div data-testid="date-field" data-props={JSON.stringify(shown)}>
      <button
        type="button"
        data-testid="date-set"
        onClick={() => onChange("2026-12-05")}
      />
      <button
        type="button"
        data-testid="date-commit"
        onClick={() => onCommit?.()}
      />
    </div>
  );
}

/** The dialog: content only while open, plus a close button standing for Escape. */
export function DialogStub(
  props: Kids & { open: boolean; onOpenChange: (o: boolean) => void },
) {
  if (!props.open) {
    return null;
  }
  return (
    <div data-testid="dialog">
      <button
        type="button"
        data-testid="dialog-close"
        onClick={() => props.onOpenChange(false)}
      />
      {props.children}
    </div>
  );
}

/** A plain box for the dialog's parts. */
export function Part(props: Kids & { className?: string; dir?: string }) {
  return (
    <div className={props.className} dir={props.dir}>
      {props.children}
    </div>
  );
}
