// MCP tool definitions: task listing, progress and messages.

export const WORK_TOOLS = [
  {
    name: "list_tasks",
    description: "List shared tasks filtered by status or assignee.",
    inputSchema: {
      type: "object",
      properties: {
        status: { type: "string" },
        assigned_to: { type: "string" },
        limit: { type: "number" },
      },
    },
  },
  {
    name: "claim_task",
    description:
      "Atomically claim an open task for an agent. Fails if another agent already owns it.",
    inputSchema: {
      type: "object",
      properties: { task_id: { type: "string" }, agent: { type: "string" } },
      required: ["task_id", "agent"],
    },
  },
  {
    name: "update_task",
    description: "Update progress, result links or task status.",
    inputSchema: {
      type: "object",
      properties: {
        task_id: { type: "string" },
        agent: { type: "string" },
        status: {
          type: "string",
          enum: ["in_progress", "blocked", "review", "completed", "cancelled"],
        },
        message: { type: "string" },
        pull_request_url: { type: "string" },
        preview_url: { type: "string" },
        metadata: { type: "object" },
      },
      required: ["task_id", "agent", "status"],
    },
  },
  {
    name: "handoff_task",
    description: "Transfer an owned task to another teammate with context.",
    inputSchema: {
      type: "object",
      properties: {
        task_id: { type: "string" },
        from_agent: { type: "string" },
        to_agent: { type: "string" },
        message: { type: "string" },
      },
      required: ["task_id", "from_agent", "to_agent", "message"],
    },
  },
  {
    name: "send_message",
    description:
      "Send a task-linked or direct message to one teammate, or broadcast when recipient is omitted.",
    inputSchema: {
      type: "object",
      properties: {
        sender: { type: "string" },
        recipient: { type: "string" },
        task_id: { type: "string" },
        message_type: {
          type: "string",
          enum: [
            "message",
            "status",
            "handoff",
            "review_request",
            "result",
            "error",
          ],
        },
        body: { type: "string" },
        metadata: { type: "object" },
      },
      required: ["sender", "body"],
    },
  },
  {
    name: "get_messages",
    description: "Read an agent inbox and mark returned messages as read.",
    inputSchema: {
      type: "object",
      properties: {
        agent: { type: "string" },
        since: { type: "string" },
        task_id: { type: "string" },
        limit: { type: "number" },
      },
      required: ["agent"],
    },
  },
];
