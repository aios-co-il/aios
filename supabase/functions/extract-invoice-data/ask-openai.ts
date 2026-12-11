import { extractionRequest } from "./extraction-request.ts";

/** The fields the tool may return; any of them can be missing. */
export type Extracted = {
  vendor_name?: string;
  invoice_number?: string;
  invoice_date?: string;
  total_amount?: number;
  vat_amount?: number;
  currency?: string;
  description?: string;
  suggested_category?: string;
};

/** OpenAI's refusal, or the fields it read (empty when its tool call is missing or unreadable). */
export type OpenAiAnswer =
  | { ok: false; status: number; text: string }
  | { ok: true; extracted: Extracted };

/** Sends the file to OpenAI and reads its tool call; a refusal is logged. */
export async function askOpenAi(
  openaiKey: string,
  dataUrl: string,
): Promise<OpenAiAnswer> {
  const aiResp = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${openaiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(extractionRequest(dataUrl)),
  });

  if (!aiResp.ok) {
    const text = await aiResp.text();
    console.error("AI error", aiResp.status, text);
    return { ok: false, status: aiResp.status, text };
  }

  const aiData = await aiResp.json();
  const call = aiData.choices?.[0]?.message?.tool_calls?.[0];
  return { ok: true, extracted: readArguments(call?.function?.arguments) };
}

/** The tool call's JSON arguments, or no fields when they are missing or not JSON. */
function readArguments(args: string | undefined): Extracted {
  if (!args) {
    return {};
  }
  try {
    return JSON.parse(args);
  } catch {
    return {};
  }
}
