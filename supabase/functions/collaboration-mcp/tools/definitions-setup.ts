// MCP tool definitions: teammates and new tasks.

export const SETUP_TOOLS = [
  {
    name: "register_agent",
    description:
      "Register or heartbeat an AIOS teammate (codex, cursor, carmen, or grok).",
    inputSchema: {
      type: "object",
      properties: {
        agent: { type: "string" },
        display_name: { type: "string" },
        capabilities: { type: "array", items: { type: "string" } },
        status: { type: "string", enum: ["online", "busy", "offline"] },
        metadata: { type: "object" },
      },
      required: ["agent"],
    },
  },
  {
    name: "list_agents",
    description: "List teammates and their current task/last heartbeat.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "create_task",
    description:
      "Create one shared task. Agents should claim it before working to prevent duplication.",
    inputSchema: {
      type: "object",
      properties: {
        agent: { type: "string" },
        title: { type: "string" },
        description: { type: "string" },
        priority: { type: "string", enum: ["low", "normal", "high", "urgent"] },
        assigned_to: { type: "string" },
        branch: { type: "string" },
        acceptance_criteria: { type: "array", items: { type: "string" } },
        metadata: { type: "object" },
      },
      required: ["agent", "title"],
    },
  },
];
