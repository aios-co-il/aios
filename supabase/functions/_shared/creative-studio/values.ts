import type { Tables } from "../database.types.ts";

export type SceneFields = Partial<
  Pick<
    Tables<"marketing_video_scenes">,
    | "title"
    | "visual_prompt"
    | "motion_prompt"
    | "overlay_text"
    | "voiceover_text"
    | "duration_s"
  >
>;

import type { executeCreativeStudioTool } from "../creative-studio-tools.ts";

/** The Supabase client the studio tools get (typed where the entry declares it). */
export type Db = Parameters<typeof executeCreativeStudioTool>[0];

/** The value as a plain object, or an empty one. */
export function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** The value when it is one of the list's strings, else undefined. */
export function pick<T extends ReadonlyArray<string>>(list: T, value: unknown) {
  return typeof value === "string" &&
    (list as ReadonlyArray<string>).includes(value)
    ? (value as T[number])
    : undefined;
}

/** The value trimmed and cut to max characters when it is a string, else undefined. */
export function text(value: unknown, max = 4000) {
  return typeof value === "string" ? value.trim().slice(0, max) : undefined;
}

/** Whether the value is an https link. */
export function isHttpUrl(value: unknown) {
  return typeof value === "string" && /^https:\/\/[^\s]+$/i.test(value);
}

/** Whether the project is a video (else a static post). */
export function isVideo(payload: Record<string, unknown>) {
  return payload.project_type === "video";
}

/** The Creative project a tool call works on, loaded inside the caller's tenant. */
export interface Project {
  id: string;
  title: string | null;
  client_id: string | null;
  current_stage_id: string | null;
  payload: Record<string, unknown>;
}

/** One tool call on a loaded project: the project, its payload and video settings, and the args. */
export interface StudioCall {
  supabase: Db;
  tenantId: string;
  itemId: string;
  project: Project;
  payload: Record<string, unknown>;
  video: Record<string, unknown>;
  args: Record<string, unknown>;
}
