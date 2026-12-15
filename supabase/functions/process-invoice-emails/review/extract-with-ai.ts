import { extractionRequest } from "./extraction-request.ts";

/** The fields AI read from an invoice. */
export type ExtractedInvoice = {
  invoice_name?: string;
  invoice_amount?: number;
  supplier_name?: string;
};

/**
 * Asks OpenAI to read a PDF or image invoice. Returns null when there is no
 * key, the file is another type, or the call or its answer fails (logged).
 */
export async function extractWithAi(
  mimeType: string,
  base64Data: string,
  openAiKey: string | undefined,
): Promise<ExtractedInvoice | null> {
  if (
    !openAiKey ||
    !(mimeType.startsWith("image/") || mimeType === "application/pdf")
  ) {
    return null;
  }
  try {
    const aiResponse = await fetch(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${openAiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(extractionRequest(mimeType, base64Data)),
      },
    );
    if (!aiResponse.ok) {
      return null;
    }
    const aiData = await aiResponse.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall?.function?.arguments) {
      return null;
    }
    return JSON.parse(toolCall.function.arguments);
  } catch (aiErr) {
    console.error("AI extraction error:", aiErr);
    return null;
  }
}
