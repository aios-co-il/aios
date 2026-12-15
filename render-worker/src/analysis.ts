// Model calls for reference analysis: transcript, shot descriptions, storyboard proposal.
import { chatJson } from "./reference-chat.ts";
import type { Shot } from "./shots.ts";

const VISION_MODEL = process.env.REFERENCE_VISION_MODEL || "gpt-4o-mini";
const PLAN_MODEL = process.env.REFERENCE_PLAN_MODEL || "gpt-4o-mini";

/** One vision call over all keyframes: what each shot shows and how it moves. */
export async function describeShots(
  openaiKey: string,
  shots: Array<Shot>,
  keyframes: Array<Uint8Array>,
) {
  const content = [
    {
      type: "text",
      text: [
        `These are ${shots.length} keyframes, one per shot of a reference ad, in order.`,
        "For each shot return: index, shot_type (Close-up, Medium shot, Wide shot, POV, Product shot, UGC handheld, Cinematic tracking), description (what is seen, 1 sentence), motion (camera and subject movement, short), on_screen_text (verbatim, or empty).",
        'Return JSON: {"shots":[{"index":1,"shot_type":"","description":"","motion":"","on_screen_text":""}]}',
      ].join("\n"),
    },
    ...keyframes
      .map((bytes, index) => [
        { type: "text", text: `Shot ${index + 1} (${shots[index].duration}s)` },
        {
          type: "image_url",
          image_url: {
            url: `data:image/jpeg;base64,${Buffer.from(bytes).toString("base64")}`,
            detail: "low",
          },
        },
      ])
      .flat(),
  ];
  const { value, usage } = await chatJson<{ shots?: unknown }>(
    openaiKey,
    VISION_MODEL,
    [{ role: "user", content }],
  );
  const described: Array<DescribedShot> = Array.isArray(value.shots)
    ? value.shots
    : [];
  return {
    shots: shots.map((shot, index) => ({
      ...shot,
      ...(described.find((row) => Number(row.index) === shot.index) ??
        described[index] ??
        {}),
      index: shot.index,
    })),
    usage,
  };
}

/**
 * New storyboard that keeps the reference's pace, shot count, durations and camera
 * language, with original content for this client. Never copies characters, brands,
 * logos or dialogue from the reference.
 */
export async function proposeStoryboard(
  openaiKey: string,
  { shots, brief }: { shots: Array<ReferenceShot>; brief: string },
) {
  const system = [
    "You are Carmen, a creative director. You turn a reference ad's STRUCTURE into an ORIGINAL storyboard for a different client.",
    "Keep: number of shots, each shot's duration, rhythm, shot types and camera movement.",
    "Never copy: characters, people's likeness, brand names, logos, products, slogans, on-screen text or dialogue from the reference. Never name animation studios (Pixar, Disney, DreamWorks…) or protected characters; describe the look instead.",
    "visualPrompt is an English image prompt for a still: what is in frame, framing, light. It must not ask for any text, letters or logos.",
    "motionPrompt is English: what moves in the shot (camera and subject).",
    "overlayText and voiceover are in Hebrew, written for the client's offer.",
  ].join("\n");
  const user = [
    `Client and brief:\n${brief || "(no brief — infer a sensible commercial for the client)"}`,
    "Reference shots (structure only):",
    ...shots.map(
      (shot) =>
        `#${shot.index} ${shot.duration}s · ${shot.shot_type ?? ""} · seen: ${shot.description ?? ""} · motion: ${shot.motion ?? ""}${shot.transcript ? ` · spoken length: ${shot.transcript.split(/\s+/).length} words` : ""}`,
    ),
    'Return JSON: {"concept":{"name":"","bigIdea":""},"frames":[{"title":"","shot":"","visualPrompt":"","motionPrompt":"","overlayText":"","voiceover":"","duration":3}]} with exactly one frame per reference shot, in order, each duration equal to that shot.',
  ].join("\n");
  const { value, usage } = await chatJson<{
    concept?: unknown;
    frames?: unknown;
  }>(openaiKey, PLAN_MODEL, [
    { role: "system", content: system },
    { role: "user", content: user },
  ]);
  return {
    concept: value.concept ?? {},
    frames: normalizeFrames(value.frames, shots),
    usage,
  };
}

const STUDIOS = /\b(pixar|disney|dreamworks|illumination|ghibli)\b/gi;

/** Model text for a frame, trimmed, with animation studio names replaced. */
function clean(value: unknown) {
  return String(value ?? "")
    .replace(STUDIOS, "animated feature")
    .trim();
}

/** Clamp the model's frames to the reference shots: same count, same durations, no studio names. */
export function normalizeFrames(frames: unknown, shots: Array<ReferenceShot>) {
  const list: Array<ProposedFrame | null | undefined> = Array.isArray(frames)
    ? frames
    : [];
  return shots.map((shot, index) => {
    const frame = list[index] ?? {};
    return {
      title: clean(frame.title) || `סצנה ${index + 1}`,
      shot: clean(frame.shot) || shot.shot_type || "Medium shot",
      visualPrompt: clean(frame.visualPrompt),
      motionPrompt: clean(frame.motionPrompt) || shot.motion || "",
      overlayText: String(frame.overlayText ?? "").trim(),
      voiceover: String(frame.voiceover ?? "").trim(),
      duration: Math.max(0.5, Math.min(30, Number(shot.duration) || 3)),
      referenceShot: shot.index,
    };
  });
}

/** What the vision model says about one shot (all model output, so nothing is checked). */
interface DescribedShot {
  index?: unknown;
  shot_type?: string;
  description?: string;
  motion?: string;
  on_screen_text?: string;
}

/** A reference shot with what the model saw in it and the words spoken over it. */
export type ReferenceShot = Shot & DescribedShot & { transcript?: string };

/** A storyboard frame as the planning model returns it. */
interface ProposedFrame {
  title?: unknown;
  shot?: unknown;
  visualPrompt?: unknown;
  motionPrompt?: unknown;
  overlayText?: unknown;
  voiceover?: unknown;
}
