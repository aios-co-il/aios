// The shape and planning price of an OpenRouter clip: the lengths and aspects each model
// family renders, the request body (the still as the first frame) and its price.
import type { MediaInput } from "./types.ts";
import {
  OPENROUTER_VIDEO_MODEL,
  videoUsdPerSecond,
} from "./openrouter-models.ts";

/** The clip model: `OPENROUTER_VIDEO_MODEL`, else the default. */
export function clipModel() {
  return process.env.OPENROUTER_VIDEO_MODEL || OPENROUTER_VIDEO_MODEL;
}

function family(model: string | null | undefined) {
  const name = String(model ?? "").toLowerCase();
  if (name.includes("veo")) {
    return "veo";
  }
  if (name.includes("seedance")) {
    return "seedance";
  }
  return "kling";
}

function between(value: unknown, min: number, max: number) {
  return Math.min(max, Math.max(min, Math.ceil(Number(value) || 5)));
}

/** Lengths each model renders: Kling v3 3–15 s, Seedance 2.5 4–30 s, Veo 3.1 4, 6 or 8 s. */
export function openRouterClipSeconds(seconds: unknown, model = clipModel()) {
  const kind = family(model);
  if (kind === "veo") {
    const value = Number(seconds) || 5;
    return value <= 4 ? 4 : value <= 6 ? 6 : 8;
  }
  if (kind === "seedance") {
    return between(seconds, 4, 30);
  }
  return between(seconds, 3, 15);
}

/** Veo takes 16:9 and 9:16 only; Kling and Seedance also take 1:1. */
export function openRouterAspect(
  aspect: string | undefined,
  model = clipModel(),
) {
  if (aspect === "16:9") {
    return "16:9";
  }
  if (aspect === "1:1" && family(model) !== "veo") {
    return "1:1";
  }
  return "9:16";
}

export function openRouterClipBody({
  prompt,
  imageUrl,
  durationS,
  aspect,
  model,
  generateAudio = false,
}: MediaInput) {
  if (!imageUrl) {
    throw new Error("openrouter needs a public image_url");
  }
  return {
    model,
    prompt,
    duration: openRouterClipSeconds(durationS, model),
    resolution: "720p",
    aspect_ratio: openRouterAspect(aspect, model),
    generate_audio: generateAudio === true,
    frame_images: [
      {
        type: "image_url",
        image_url: { url: imageUrl },
        frame_type: "first_frame",
      },
    ],
  };
}

/** A clip's planning price on `model`; a Kling clip is billed for 5 s at least (3 s cost $0.42). */
export function clipUsd(model: string, durationS: unknown) {
  const seconds = openRouterClipSeconds(durationS, model);
  const billed = family(model) === "kling" ? Math.max(5, seconds) : seconds;
  return +(billed * videoUsdPerSecond(model)).toFixed(2);
}
