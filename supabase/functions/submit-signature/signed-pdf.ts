/** Whether the signed PDF was made in this request, and why not. */
export type PdfOutcome = { pdfGenerated: boolean; pdfError: string | null };

/** Asks generate-signed-pdf for the document's signed PDF. */
async function runPdf(documentId: unknown): Promise<PdfOutcome> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const pdfRes = await fetch(
    `${supabaseUrl}/functions/v1/generate-signed-pdf`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ documentId }),
    },
  );
  const pdfBody = await pdfRes.json().catch(() => ({}));
  if (!pdfRes.ok || pdfBody?.error) {
    const errMsg = pdfBody?.error || `pdf_http_${pdfRes.status}`;
    console.error("[submit-signature] pdf generation failed", errMsg);
    return { pdfGenerated: false, pdfError: errMsg as string };
  }
  return { pdfGenerated: true, pdfError: null };
}

/**
 * Starts the signed PDF of a completed document: in the background when the
 * runtime allows it (the signer gets an immediate answer), else inline. The
 * signature is already saved, so a failure is reported, never thrown.
 */
export async function startSignedPdf(documentId: unknown): Promise<PdfOutcome> {
  try {
    const edgeRuntime = (
      globalThis as {
        EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void };
      }
    ).EdgeRuntime;
    if (edgeRuntime?.waitUntil) {
      edgeRuntime.waitUntil(
        runPdf(documentId).catch((err) =>
          console.error("[submit-signature] pdf background failed", err),
        ),
      );
      return { pdfGenerated: false, pdfError: null };
    }
    return await runPdf(documentId);
  } catch (err) {
    console.error("[submit-signature] pdf trigger failed", err);
    return {
      pdfGenerated: false,
      pdfError: err instanceof Error ? err.message : String(err),
    };
  }
}
