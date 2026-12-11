import type { Tables } from "@/integrations/supabase/types";

/** The editable profile fields of an agent row, as the form starts them. */
export function initialForm(agent: Tables<"ai_agents">) {
  return {
    name: agent.name || "",
    talent: agent.talent || "",
    personality: agent.personality || "",
    soul: agent.soul || "",
    system_prompt: agent.system_prompt || "",
    writing_style: agent.writing_style || "",
    response_length: agent.response_length || "",
    language: agent.language || "he",
    max_tool_rounds: agent.max_tool_rounds ?? 25,
    active: agent.active ?? true,
    metadata:
      agent.metadata &&
      typeof agent.metadata === "object" &&
      !Array.isArray(agent.metadata)
        ? agent.metadata
        : {},
  };
}

/** The profile form's state. */
export type ProfileForm = ReturnType<typeof initialForm>;

/** Merges a patch into the form and marks it dirty. */
export type ProfileUpdate = (patch: Partial<ProfileForm>) => void;
