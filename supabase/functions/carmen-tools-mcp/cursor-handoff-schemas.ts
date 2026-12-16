/** MCP tool definition shape returned by `tools/list`. */
export type CursorHandoffToolDef = {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
};

const TOOL_NAMES = new Set([
  "cursor_launch",
  "cursor_status",
  "cursor_message",
]);

/** MCP tool schemas exposed by carmen-tools-mcp for the Cursor two-way pipe. */
export const CURSOR_HANDOFF_TOOLS: Array<CursorHandoffToolDef> = [
  {
    name: "cursor_launch",
    description:
      "Launch a Cursor Cloud Agent for a task and bind its reply back to an active Claude project reply_session (max 30 launches/hour/tenant).",
    inputSchema: {
      type: "object",
      properties: {
        task: {
          type: "string",
          description: "Full task instructions for the Cursor Cloud Agent.",
        },
        reply_session: {
          type: "string",
          description:
            "Active Claude project route session id (session_...) where the agent's answer should be delivered.",
        },
        starting_ref: {
          type: "string",
          description:
            "Git branch or ref to branch from (defaults to 'develop').",
        },
        name: {
          type: "string",
          description: "Optional display name for the Cursor agent.",
        },
      },
      required: ["task", "reply_session"],
    },
  },
  {
    name: "cursor_status",
    description:
      "Check a Cursor handoff's live agent and latest run status (status, branch, PR URL, summary).",
    inputSchema: {
      type: "object",
      properties: {
        handoff_id: {
          type: "string",
          description: "UUID returned by cursor_launch.",
        },
      },
      required: ["handoff_id"],
    },
  },
  {
    name: "cursor_message",
    description:
      "Send a follow-up message to an existing Cursor handoff's agent session (handles busy/gone states cleanly).",
    inputSchema: {
      type: "object",
      properties: {
        handoff_id: {
          type: "string",
          description: "UUID returned by cursor_launch.",
        },
        text: {
          type: "string",
          description: "Follow-up message to deliver to the Cursor agent.",
        },
      },
      required: ["handoff_id", "text"],
    },
  },
];

/** Returns true when `name` is handled locally by the Cursor handoff tools module. */
export function isCursorHandoffTool(name: string): boolean {
  return TOOL_NAMES.has(name);
}
