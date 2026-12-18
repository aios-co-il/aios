import { forwardRef, useEffect, useRef } from "react";
import { detectMediaKind } from "../signatureDocumentMedia";
import { usePdfDocument } from "../usePdfDocument";
import { PdfPageCanvas } from "./PdfPageCanvas";
import { usePdfPageRender, usePdfRenderState } from "./usePdfPageRender";
import { useStageHeight } from "./useStageHeight";
import type { SignatureDocumentViewerProps } from "./viewerProps";

/**
 * Renders a document page and overlays children inside the exact page box.
 * Field % coordinates are relative to this page box (forwarded ref).
 */
export const SignatureDocumentViewer = forwardRef<
  HTMLDivElement,
  SignatureDocumentViewerProps
>(function SignatureDocumentViewer(
  {
    fileUrl,
    mediaKind,
    forcePdf,
    page = 1,
    loading,
    error,
    className = "",
    onHeightChange,
    onNumPagesChange,
    onPointerDown,
    onPointerUp,
    children,
  },
  ref,
) {
  const pageStageRef = useRef<HTMLDivElement | null>(null);
  function setPageStageRef(node: HTMLDivElement | null): void {
    pageStageRef.current = node;
    if (typeof ref === "function") {
      ref(node);
    } else if (ref) {
      ref.current = node;
    }
  }

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderState = usePdfRenderState();
  const { rendering, renderError, pdfReady } = renderState;

  const kind = forcePdf ? "pdf" : detectMediaKind(fileUrl, mediaKind);
  const {
    pdf,
    numPages,
    loading: pdfLoading,
    error: pdfError,
  } = usePdfDocument(fileUrl, kind === "pdf");

  useEffect(() => {
    onNumPagesChange?.(kind === "pdf" ? numPages : 1);
  }, [kind, numPages, onNumPagesChange]);

  useStageHeight(pageStageRef, onHeightChange, {
    fileUrl,
    pdfReady,
    kind,
    page,
  });
  usePdfPageRender({
    state: renderState,
    fileUrl,
    kind,
    pdf,
    page,
    canvasRef,
    pageStageRef,
    onHeightChange,
  });

  if (loading || (kind === "pdf" && pdfLoading && !pdf)) {
    return (
      <p className="text-center text-muted-foreground py-12">טוען מסמך...</p>
    );
  }

  if (error || pdfError) {
    return (
      <p className="text-center text-destructive py-12">{error || pdfError}</p>
    );
  }

  if (!fileUrl) {
    return (
      <p className="text-center text-destructive py-12">
        לא ניתן לטעון את המסמך
      </p>
    );
  }

  const showOverlays = kind === "image" || (kind === "pdf" && pdfReady);

  return (
    <div
      className={`w-full max-w-full overflow-hidden ${className}`}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
    >
      <div
        ref={setPageStageRef}
        data-sig-page-stage
        data-sig-page={page}
        className="relative w-full mx-auto leading-none"
      >
        {kind === "pdf" && (
          <PdfPageCanvas
            canvasRef={canvasRef}
            pdfReady={pdfReady}
            rendering={rendering}
            renderError={renderError}
          />
        )}

        {kind === "image" && (
          <img
            src={fileUrl}
            alt="Document"
            className="w-full h-auto block select-none pointer-events-none"
            draggable={false}
            onLoad={() => {
              if (onHeightChange && pageStageRef.current) {
                onHeightChange(
                  pageStageRef.current.getBoundingClientRect().height,
                );
              }
            }}
          />
        )}

        {kind === "other" && (
          <div className="w-full bg-muted/30 p-8 text-center text-sm text-muted-foreground">
            תצוגת PDF לא זמינה לקובץ זה — העלה PDF או תמונה להצבת שדות מדויקת.
          </div>
        )}

        {showOverlays && children}
      </div>
    </div>
  );
});
