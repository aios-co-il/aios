import { SKILLS_PROMPTS, TASK_MODE_PROMPTS } from "./skills-prompts.ts";

export function buildModesAndSkills(
  taskMode?: string,
  taskSkills?: Array<string>,
  activeModes?: Array<string>,
  activeSkills?: Array<string>,
): string {
  let section = "";

  // Task-level mode override
  if (taskMode && TASK_MODE_PROMPTS[taskMode]) {
    section += `\n\n=== מוד משימה ===\n${TASK_MODE_PROMPTS[taskMode]}`;
  }

  // Task-level skills
  if (taskSkills && taskSkills.length > 0) {
    const prompts = taskSkills.map((s) => SKILLS_PROMPTS[s]).filter(Boolean);
    if (prompts.length > 0) {
      section += `\n\n=== סקילז למשימה זו ===\n${prompts.join("\n")}`;
    }
  }

  // Active modes
  if (activeModes && activeModes.length > 0) {
    const modePrompts = activeModes
      .map((m) => TASK_MODE_PROMPTS[m])
      .filter(Boolean);
    if (modePrompts.length > 0) {
      section += `\n\n=== מצבי פעולה פעילים ===\n${modePrompts.join("\n")}`;
    }
  }

  // Active skills
  if (activeSkills && activeSkills.length > 0) {
    const skillPrompts = activeSkills
      .map((s) => SKILLS_PROMPTS[s])
      .filter(Boolean);
    if (skillPrompts.length > 0) {
      section += `\n\n=== סקילז פעילים ===\n${skillPrompts.join("\n")}`;
    }
  }

  return section;
}
