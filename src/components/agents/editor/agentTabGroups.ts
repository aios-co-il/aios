export function isCarmen(name: string) {
  const n = (name || "").toLowerCase();
  return n.includes("carmen") || name?.includes("כרמן");
}

export type AgentTabGroup = {
  label: string;
  items: Array<{ value: string; label: string }>;
};

/** The settings menu's tab groups; Carmen also gets her WhatsApp access tab. */
export function agentTabGroups(carmen: boolean): Array<AgentTabGroup> {
  return [
    {
      label: "תצורה",
      items: [
        { value: "profile", label: "⚙️ פרופיל" },
        { value: "goals", label: "🎯 מטרות" },
        { value: "tools", label: "🛠️ כלים" },
        { value: "registry", label: "📚 מאגר כלים" },
        { value: "mcp", label: "🔌 MCP" },
        { value: "supervisor", label: "👑 Supervisor" },
        ...(carmen
          ? [
              {
                value: "conversation-access",
                label: "📱 הרשאות WhatsApp" as const,
              },
            ]
          : []),
      ],
    },
    {
      label: "תפעול וניטור",
      items: [
        { value: "tasks", label: "📋 משימות (סוכן זה)" },
        { value: "runs", label: "🔁 ריצות" },
        { value: "evals", label: "✅ Evals" },
        { value: "approvals", label: "🛡️ אישורים" },
        { value: "cost", label: "💰 עלות" },
      ],
    },
    {
      label: "ידע ופרסונליזציה",
      items: [
        { value: "knowledge", label: "📖 ידע" },
        { value: "memory", label: "🧠 זיכרון" },
        { value: "user-profiles", label: "👥 פרופילי משתמשים" },
      ],
    },
    {
      label: "זהות והתפתחות",
      items: [
        { value: "skins", label: "🎭 סקינז" },
        { value: "access", label: "🛡️ גישות" },
        { value: "learning", label: "🧬 למידה עצמית" },
      ],
    },
  ];
}

/** The menu label of a tab value, or "פרופיל" for an unknown one. */
export function activeTabLabel(groups: Array<AgentTabGroup>, value: string) {
  return (
    groups.flatMap((g) => g.items).find((i) => i.value === value)?.label ||
    "פרופיל"
  );
}
