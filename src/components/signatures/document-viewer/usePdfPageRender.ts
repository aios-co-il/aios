/** Draws one PDF page into the viewer's canvas and tracks its progress. */
import { useEffect, useState, type RefObject } from "react";
import type { SignatureMediaKind } from "../signatureDocumentMedia";
import { renderPdfPageToCanvas, usePdfDocument } from "../usePdfDocument";

type Pdf = NonNullable<ReturnType<typeof usePdfDocument>["pdf"]>;

/** The render's progress: drawing, its error, and whether the page is ready. */
export function usePdfRenderState() {
  const [rendering, setRendering] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [pdfReady, setPdfReady] = useState(false);
  return {
    rendering,
    setRendering,
    renderError,
    setRenderError,
    pdfReady,
    setPdfReady,
  };
}

type RenderInput = {
  state: ReturnType<typeof usePdfRenderState>;
  fileUrl: string | null;
  kind: SignatureMediaKind;
  pdf: Pdf | null | undefined;
  page: number;
  canvasRef: RefObject<HTMLCanvasElement>;
  pageStageRef: RefObject<HTMLDivElement | null>;
  onHeightChange?: (height: number) => void;
};

/** Renders `page` (clamped to the document) at the stage's width; images count as ready. */
export function usePdfPageRender(input: RenderInput): void {
  const { state, fileUrl, kind, pdf, page, canvasRef, pageStageRef } = input;
  const { onHeightChange } = input;
  const { setRendering, setRenderError, setPdfReady } = state;
  useEffect(() => {
    if (!fileUrl || kind !== "pdf" || !pdf) {
      setPdfReady(kind === "image");
      return;
    }

    let cancelled = false;
    setRendering(true);
    setRenderError(null);
    setPdfReady(false);

    (async () => {
      try {
        const canvas = canvasRef.current;
        const stage = pageStageRef.current;
        if (!canvas || cancelled) {
          return;
        }

        const parentWidth =
          stage?.clientWidth || stage?.parentElement?.clientWidth || 800;
        const safePage = Math.min(Math.max(1, page), pdf.numPages || 1);
        await renderPdfPageToCanvas(pdf, safePage, canvas, parentWidth);
        if (cancelled) {
          return;
        }

        setPdfReady(true);
        if (onHeightChange && pageStageRef.current) {
          onHeightChange(pageStageRef.current.getBoundingClientRect().height);
        }
      } catch (err) {
        if (!cancelled) {
          setRenderError(
            err instanceof Error ? err.message : "שגיאה בטעינת PDF",
          );
        }
      } finally {
        if (!cancelled) {
          setRendering(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    fileUrl,
    kind,
    pdf,
    page,
    onHeightChange,
    canvasRef,
    pageStageRef,
    setPdfReady,
    setRenderError,
    setRendering,
  ]);
}
