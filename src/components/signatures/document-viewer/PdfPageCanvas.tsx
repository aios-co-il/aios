/** The PDF page's canvas, hidden until drawn, with a progress or error cover. */
import type { RefObject } from "react";

export function PdfPageCanvas(props: {
  canvasRef: RefObject<HTMLCanvasElement>;
  pdfReady: boolean;
  rendering: boolean;
  renderError: string | null;
}) {
  const { rendering, renderError } = props;
  return (
    <>
      <canvas
        ref={props.canvasRef}
        className="block w-full h-auto select-none pointer-events-none"
        style={{ visibility: props.pdfReady ? "visible" : "hidden" }}
      />
      {(rendering || renderError) && (
        <div className="absolute inset-0 flex items-center justify-center bg-muted/40 pointer-events-none z-[5] min-h-[320px]">
          <p className="text-muted-foreground text-sm px-4 text-center">
            {renderError || "מעבד PDF..."}
          </p>
        </div>
      )}
    </>
  );
}
