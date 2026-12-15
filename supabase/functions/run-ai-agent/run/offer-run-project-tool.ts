import type { RunState } from "./state.ts";
import { ALL_TOOLS } from "../tool-catalog.ts";

const TOOL = "contact_project";

/**
 * Offers contact_project only on a turn whose caller has projects they may reach (aios#1624),
 * whatever the message's tool routing picked, and names those projects in the prompt. Every
 * other turn never sees the tool. A tool switched off in Carmen's settings stays off.
 */
export async function offerRunProjectTool(
  run: RunState,
): Promise<Response | string | void> {
  const disabled = (run.agent.disabled_tools || []).includes(TOOL);
  if (!run.projectRoutes?.length || disabled || run.pinSkillsOnly) {
    run.filteredTools = run.filteredTools.filter((t) => t.name !== TOOL);
    run.promotedToolNames.delete(TOOL);
    return;
  }

  const tool = ALL_TOOLS.find((t) => t.name === TOOL);
  if (tool && !run.filteredTools.some((t) => t.name === TOOL)) {
    run.filteredTools = [...run.filteredTools, tool];
  }
  run.promotedToolNames.add(TOOL);
  run.systemPrompt += `\n\n${projectsPromptSection(run.projectRoutes)}`;
}

/** The prompt lines that name the caller's projects. */
function projectsPromptSection(routes: RunState["projectRoutes"]): string {
  const lines = routes.map((route) => {
    const names = [route.trigger_word, ...route.aliases]
      .filter((name) => name !== route.label)
      .join(", ");
    const also = names ? ` (גם: ${names})` : "";
    const what = route.description ? ` — ${route.description}` : "";
    return `- ${route.label}${also}${what}`;
  });
  return [
    "🧭 פרויקטי Claude של המשתמש (הכלי contact_project):",
    ...lines,
    "מה שאת יודעת לבד (לקוחות, לידים, משימות) עני בעצמך. העבירי לפרויקט כשהמשתמש מבקש זאת, או כשנדרשים מייל, יומן, דרייב, תיאום בין פרויקטים או עבודה ארוכה (ל-PA). אחרי ההעברה כתבי משפט קצר אחד לכל היותר (למשל: 👀 העברתי ל-PA), בלי ״אני בודקת״ ובלי הודעות ביניים: התשובה של הפרויקט תגיע לשיחה מעצמה.",
  ].join("\n");
}
