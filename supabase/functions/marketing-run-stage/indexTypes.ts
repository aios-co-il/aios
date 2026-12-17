import type { Tables } from "../_shared/database.types.ts";

export type StageAgent = Pick<
  Tables<"ai_agents">,
  "system_prompt" | "personality" | "writing_style"
>;

export interface StageOutput {
  image_url?: string | null;
  image_model?: string;
  image_size?: string;
  text?: string | null;
}
