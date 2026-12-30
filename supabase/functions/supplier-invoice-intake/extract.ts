import { encodeBase64 } from "jsr:@std/encoding@1/base64";
import {
  AI_CHAT_MODEL,
  estimateOpenAICostUSD,
  logAiUsage,
} from "../_shared/ai.ts";
import { openAiKeyFor } from "../_shared/org-keys/paying-org.ts";
import { parseExtraction } from "./parse-extraction.ts";

/** What the model read from one invoice. Every field may be missing. */
export type ExtractedInvoice = {
  isInvoice: boolean;
  supplierName: string | null;
  supplierCategory: string | null;
  invoiceName: string | null;
  invoiceNumber: string | null;
  totalAmount: number | null;
  vatAmount: number | null;
  currency: string | null;
  invoiceDate: string | null;
};

/** The invoice to read: a stored file's bytes, or the text of a message body. */
export type InvoiceSource =
  | { kind: "file"; bytes: Uint8Array; contentType: string; filename: string }
  | { kind: "text"; text: string };

/** Reads an invoice; null when no AI key is set or the call fails. */
export type ExtractInvoice = (
  source: InvoiceSource,
  context: { subject: string; from: string; tenantId: string },
) => Promise<ExtractedInvoice | null>;

const PROMPT = `You read supplier invoices and receipts for an Israeli business. The document may be in Hebrew or English.
Return JSON with these keys:
- is_invoice: true when this is an invoice, tax invoice, receipt or bill; false for logos, signatures, marketing or anything else.
- supplier_name: the company that issued it (the vendor, not the customer). For a Stripe or Paddle receipt, the merchant's name.
- supplier_category: one of "software" (software, SaaS, servers, hosting, domains, APIs, AI tools), "advertising" (Meta, Facebook, Instagram, Google Ads, TikTok and other ad spend), "media", "design", "creative", "dev" (freelance development work), "campaigner", "other".
- invoice_name: a short description, e.g. "Vercel Pro - November 2026".
- invoice_number: the invoice or receipt number.
- total_amount: the total charged, including VAT, as a number.
- vat_amount: the VAT (מע"מ) amount as a number, 0 when the invoice shows none.
- currency: ISO code such as ILS, USD or EUR.
- invoice_date: the invoice date as YYYY-MM-DD.
Use null for anything the document does not show.`;

const MAX_TEXT_CHARS = 12_000;

/** Reads the invoice with the chat model in JSON mode. */
export async function extractInvoice(
  source: InvoiceSource,
  context: { subject: string; from: string; tenantId: string },
): Promise<ExtractedInvoice | null> {
  const key = await openAiKeyFor(context.tenantId);
  if (!key) {
    return null;
  }

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: AI_CHAT_MODEL,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: PROMPT },
        { role: "user", content: userContent(source, context) },
      ],
    }),
  });
  if (!response.ok) {
    console.error(
      "[supplier-invoice-intake] extraction failed:",
      response.status,
      (await response.text()).slice(0, 200),
    );
    return null;
  }

  const body = await response.json();
  logUsage(body, context.tenantId);

  return parseExtraction(body?.choices?.[0]?.message?.content);
}

/** The user message: the email's subject and sender, then the document itself. */
function userContent(
  source: InvoiceSource,
  context: { subject: string; from: string },
) {
  const header = `Email subject: ${context.subject}\nEmail from: ${context.from}`;
  if (source.kind === "text") {
    return `${header}\n\nEmail body:\n${source.text.slice(0, MAX_TEXT_CHARS)}`;
  }
  const dataUrl = `data:${source.contentType};base64,${encodeBase64(source.bytes)}`;
  // PDFs go as a file part; the chat API reads only pictures as image_url.
  const document =
    source.contentType === "application/pdf"
      ? {
          type: "file",
          file: { filename: source.filename, file_data: dataUrl },
        }
      : { type: "image_url", image_url: { url: dataUrl } };

  return [{ type: "text", text: header }, document];
}

/** Records the call's tokens and cost on ai_usage_log. */
function logUsage(
  body: { usage?: { prompt_tokens?: number; completion_tokens?: number } },
  tenantId: string,
) {
  const tokensIn = body?.usage?.prompt_tokens ?? 0;
  const tokensOut = body?.usage?.completion_tokens ?? 0;
  logAiUsage({
    source: "supplier-invoice-intake",
    model: AI_CHAT_MODEL,
    tokens_in: tokensIn,
    tokens_out: tokensOut,
    cost_usd: estimateOpenAICostUSD(AI_CHAT_MODEL, tokensIn, tokensOut),
    tenant_id: tenantId,
  });
}
