/** Varied prompt contexts for carmen-prompt-v2.characterization.test.ts. */
// deno-lint-ignore-file no-explicit-any
const MODES = [
  "sales",
  "support",
  "copywriting",
  "analyst",
  "scheduler",
  "onboarding",
  "unknown",
];
const SKILLS = [
  "lead-qualifier",
  "follow-up",
  "proposal-writer",
  "meeting-prep",
  "facebook-account-setup",
  "crm-health-monitor",
  "nope",
];

function pick<T>(items: Array<T>, i: number): T {
  return items[i % items.length];
}

function agentFor(i: number): any {
  return {
    name: pick(["Carmen", "Lilo", "כרמן"], i),
    personality: i % 3 ? "p" : null,
    soul: i % 5 ? "s" : null,
    talent: i % 7 ? "t" : null,
    system_prompt: i % 2 ? "custom" : null,
    writing_style: pick(
      [null, "formal", "casual", "friendly", "empathetic", "professional"],
      i,
    ),
    response_length: pick([null, "short", "detailed", "medium"], i + 1),
    active_modes: i % 4 ? [pick(MODES, i)] : [],
    active_skills: i % 3 ? [pick(SKILLS, i), "seo"] : undefined,
    allowed_tools: i % 2 ? ["a", "send_whatsapp"] : undefined,
    metadata:
      i % 6
        ? {
            prompt_version: pick(["v1", "v2"], i),
            assistant_name: i % 4 ? "Mimi" : undefined,
          }
        : null,
  };
}

function callerFor(i: number): any {
  if (!(i % 4)) {
    return undefined;
  }
  return {
    callerName: i % 3 ? "Dana" : undefined,
    callerCampaignerId: i % 2 ? "c1" : undefined,
    callerRole: pick(["admin", "campaigner", "super_admin", undefined], i),
    isManagerRole: !!(i % 2),
    isTeamManager: !!(i % 5),
    managedAgencyIds: i % 3 ? ["a"] : [],
  };
}

/** 400 contexts that vary every field the builders read. */
export function promptContexts(): Array<any> {
  const contexts: Array<any> = [];
  for (let i = 0; i < 400; i++) {
    contexts.push({
      agent: agentFor(i),
      tenant: {
        tenantName: "T",
        tenantId: "t1",
        ownAgencyList: i % 2 ? "A,B" : "",
        sharedAgencyList: i % 3 ? "S" : "",
        sharedAgenciesCount: i % 3,
        leadsByStatus: i % 2 ? { new: 3, won: 1 } : {},
        totalLeads: i,
        activeClients: i % 9,
        openTasks: i % 4,
      },
      caller: callerFor(i),
      memory:
        i % 2
          ? {
              instructionItems: [{ key: "k", content: "c", category: "x" }],
              otherItems:
                i % 4 ? [{ key: "o", content: "p", category: "y" }] : [],
            }
          : { instructionItems: [], otherItems: [] },
      leadData: i % 5 ? { name: "x", phone: "05" } : undefined,
      taskMode: i % 3 ? pick(MODES, i) : undefined,
      taskSkills: i % 2 ? [pick(SKILLS, i)] : undefined,
      isWhatsApp: !!(i % 2),
      currentDate: "11.12.2026",
      currentTime: "10:00",
      todayISO: "2026-12-11",
      tomorrowISO: "2026-12-12",
    });
  }
  return contexts;
}
