import { estimateOpenAICostUSD } from "../ai.ts";
import { logAiUsage } from "../ai-usage-log.ts";
import { imageDataUrl, sniffImageMime } from "../image-data-url.ts";
import { resolveOpenAIKey } from "./resolve-key.ts";

/**
 * Vision chat (gpt-4o-mini) returning parsed JSON. Images are inlined as
 * base64 data URLs. Used e.g. to read speaker name labels off meeting
 * screenshots. Returns null on any failure.
 */
export async function aiVisionJSON(
  prompt: string,
  images: Array<Blob>,
  opts?: {
    model?: string;
    /** The key to run on; AIOS's when not given, none when null. */
    key?: string | null;
  },
  // deno-lint-ignore no-explicit-any
): Promise<any | null> {
  const key = opts?.key === undefined ? await resolveOpenAIKey() : opts.key;
  if (!key || images.length === 0) {
    return null;
  }
  try {
    // deno-lint-ignore no-explicit-any
    const content: Array<any> = [{ type: "text", text: prompt }];
    for (const img of images) {
      const bytes = new Uint8Array(await img.arrayBuffer());
      content.push({
        type: "image_url",
        // Bytes of no known picture type keep the type this call always sent.
        image_url: {
          url: imageDataUrl(bytes, sniffImageMime(bytes) ?? "image/jpeg"),
        },
      });
    }
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: opts?.model || "gpt-4o-mini",
        response_format: { type: "json_object" },
        messages: [{ role: "user", content }],
      }),
    });
    if (!r.ok) {
      console.error("[vision] error", r.status, (await r.text()).slice(0, 200));
      return null;
    }
    const j = await r.json();
    const visionModel = opts?.model || "gpt-4o-mini";
    logAiUsage({
      source: "aiVisionJSON",
      model: visionModel,
      tokens_in: j?.usage?.prompt_tokens ?? null,
      tokens_out: j?.usage?.completion_tokens ?? null,
      cost_usd: estimateOpenAICostUSD(
        visionModel,
        j?.usage?.prompt_tokens ?? 0,
        j?.usage?.completion_tokens ?? 0,
      ),
    });
    return JSON.parse(j?.choices?.[0]?.message?.content ?? "null");
  } catch (e) {
    console.error("[vision] failed", e);
    return null;
  }
}
