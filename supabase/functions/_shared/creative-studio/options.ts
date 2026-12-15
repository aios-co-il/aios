/** The values the Creative studio tools accept, one list per argument. */
export const FORMATS = ["1:1", "4:5", "9:16", "16:9"] as const;
export const STILL_MODELS = [
  "gpt-image-2.5-sunburst",
  "gpt-image-1",
  "nano-banana-pro",
] as const;
export const SCENE_ENGINES = [
  "mock",
  "kling",
  "elevenlabs",
  "higgsfield",
  "openrouter",
] as const;
export const SOUND_ENGINES = ["elevenlabs", "higgsfield"] as const;
export const ATTACH_ROLES = [
  "logo",
  "style_reference",
  "brand_book",
  "character",
] as const;
export const UI_ACTIONS = [
  "produce_video",
  "generate_variations",
  "single_variation",
  "revise_variation",
  "regenerate_frame",
  "animate_scene",
  "approve_to_campaigns",
  "focus_scene",
  "focus_variation",
  "open_drawer",
] as const;
export const DRAWERS = [
  "projects",
  "project",
  "scene",
  "edit",
  "versions",
] as const;

export type UiAction = (typeof UI_ACTIONS)[number];
