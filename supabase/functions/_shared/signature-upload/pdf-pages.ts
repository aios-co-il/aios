/** What the signing flow needs to know about a PDF before anyone is asked to sign it. */
import { PDFDocument, type PDFPage } from "https://esm.sh/pdf-lib@1.17.1";

export type PdfPages = {
  count: number;
  /** Pages, from 1, on which a field would be printed away from where the signer saw it. */
  shifted: Array<number>;
};

/** Opens the PDF as generate-signed-pdf will, so a file it can't stamp is refused before signing. */
export async function readPdfPages(bytes: Uint8Array): Promise<PdfPages> {
  const pdf = await PDFDocument.load(bytes).catch((error: unknown) => {
    console.warn("[signature-document] PDF not opened:", String(error));
    throw new Error(
      "the file is not a PDF that can be signed: it is damaged or locked with a password",
    );
  });
  const pages = pdf.getPages();
  return {
    count: pages.length,
    shifted: pages.flatMap((page, index) =>
      isShifted(page) ? [index + 1] : [],
    ),
  };
}

/**
 * The signer sees the page turned and cropped, and generate-signed-pdf measures the plain sheet, so
 * the two agree only on an upright page that is shown whole.
 */
function isShifted(page: PDFPage): boolean {
  const { width, height } = page.getSize();
  const crop = page.getCropBox();
  const offsets = [crop.x, crop.y, crop.width - width, crop.height - height];
  return (
    page.getRotation().angle % 360 !== 0 ||
    offsets.some((offset) => Math.abs(offset) > 1)
  );
}
