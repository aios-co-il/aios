// OpenRouter video API (async jobs): POST /api/v1/videos, poll /videos/{id},
// download /videos/{id}/content with the key. Image-to-video sends the still
// as the first frame, so the worker signs a URL OpenRouter can fetch.
// A talking scene goes to OPENROUTER_TALKING_MODEL (Veo 3.1) with audio on and
// the Hebrew line in the prompt, so the clip speaks it with matching lips.
// Request shape is from the docs; verify the talking slug, generate_audio and
// Hebrew speech with one paid call before relying on it.
import { flagged } from "../guard.ts";
import { providerJson } from "./json.ts";
import {
  clipModel,
  clipUsd,
  openRouterClipBody,
  openRouterClipSeconds,
} from "./openrouter-clip.ts";
import { fallbackVideoModels, modelGone } from "./openrouter-models.ts";
import { openRouterBase, pollOpenRouterJob } from "./openrouter-poll.ts";
import type { OpenRouterVideoResponse } from "./responses.ts";
import type {
  EstimateInput,
  FetchImpl,
  MediaInput,
  SubmitResult,
  VideoProvider,
} from "./types.ts";

export const OPENROUTER_TALKING_MODEL = "google/veo-3.1";
const TALKING_MODEL = () =>
  process.env.OPENROUTER_TALKING_MODEL || OPENROUTER_TALKING_MODEL;
// Veo 3.1 with audio: planning estimate until the first paid talking clip.
const TALKING_USD_PER_SECOND = () =>
  Number(process.env.OPENROUTER_TALKING_USD_PER_SECOND) || 0.4;

/** Raised before OpenRouter accepted a job: nothing was charged, so the clip may fall back. */
const beforeSubmit = (message: string, status?: number) =>
  Object.assign(new Error(message), { submitted: false, status });

/** The OpenRouter video engine on the tenant's OpenRouter key; Veo for a talking scene. */
export function openRouterProvider({
  apiKey,
  model,
  fetchImpl = fetch,
}: {
  apiKey?: string | null;
  model?: string | null;
  fetchImpl?: FetchImpl;
} = {}): OpenRouterProvider {
  const chosen = model || clipModel();
  const auth = () => {
    if (!apiKey) {
      throw beforeSubmit(
        "OpenRouter needs a connected OpenRouter brain with a key (brains, connections and AI keys)",
      );
    }
    return {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    };
  };
  /** Starts a job from a ready request body (any video model on OpenRouter). */
  const submitBody = async (body: object): Promise<SubmitResult> => {
    const response = await fetchImpl(`${openRouterBase()}/videos`, {
      method: "POST",
      headers: auth(),
      body: JSON.stringify(body),
    });
    const data = await providerJson<OpenRouterVideoResponse>(response);
    if (!response.ok) {
      const message = `openrouter submit ${response.status}: ${JSON.stringify(data.error ?? data).slice(0, 300)}`;
      throw Object.assign(beforeSubmit(message, response.status), {
        modelUnavailable: modelGone(response.status, message),
      });
    }
    if (!data.id) {
      throw beforeSubmit("openrouter submit returned no job id");
    }
    return { jobId: data.id };
  };
  return {
    name: "openrouter",
    model: chosen,
    needsPublicImage: true,
    // A talking scene is made in one pass on the talking model (jobs/clip.ts).
    nativeSpeech: true,
    talkingModel: TALKING_MODEL(),
    estimate({ durationS, talking = false }: EstimateInput) {
      if (talking) {
        const seconds = openRouterClipSeconds(durationS, TALKING_MODEL());
        return {
          credits: 0,
          usd: +(seconds * TALKING_USD_PER_SECOND()).toFixed(2),
        };
      }
      return { credits: 0, usd: clipUsd(chosen, durationS) };
    },
    async submit(input: MediaInput): Promise<SubmitResult> {
      const talking = input.talking === true;
      // A clip moves to the next model only when OpenRouter refused the one before it, so
      // nothing was accepted or charged yet.
      // A replacement never costs more than the chosen model the user approved the price of.
      const approvedUsd = clipUsd(chosen, input.durationS);
      const models = talking
        ? [TALKING_MODEL()]
        : [...new Set([chosen, ...fallbackVideoModels()])].filter(
            (model) => clipUsd(model, input.durationS) <= approvedUsd + 0.005,
          );
      let refusal: unknown = null;
      for (const submitModel of models) {
        try {
          const { jobId } = await submitBody(
            openRouterClipBody({
              ...input,
              model: submitModel,
              generateAudio: talking,
            }),
          );
          return talking || submitModel !== chosen
            ? { jobId, model: submitModel }
            : { jobId };
        } catch (error) {
          if (!flagged(error, "modelUnavailable")) {
            throw error;
          }
          refusal = error;
        }
      }
      throw refusal;
    },
    submitBody,
    poll: (jobId: string) => pollOpenRouterJob(fetchImpl, auth, jobId),
  };
}

/** The OpenRouter engine, which also starts jobs from a ready body (HeyGen lip sync). */
export interface OpenRouterProvider extends VideoProvider {
  talkingModel: string;
  submitBody(body: object): Promise<SubmitResult>;
}
