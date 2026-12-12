// The tools carmen-mcp lists: ask_carmen, Carmen's text reply to a request.
export const TOOLS = [
  {
    name: "ask_carmen",
    description:
      "Ask Carmen — the AIOS operational CEO agent (Marketing Captain / כרמן). " +
      "She has live access to clients, leads, campaigns, tasks, finances, reports, memory, and can execute actions in the system. " +
      "Use for any question about the business data, operational requests, pulse checks, client updates, or multi-step work Carmen can do herself. " +
      "Returns Carmen's reply in Hebrew (usually). Pass conversation_id from a prior call to continue the same thread. " +
      "Synchronous — waits for Carmen to finish (may take up to ~2 minutes on heavy tool use).",
    inputSchema: {
      type: "object",
      properties: {
        message: {
          type: "string",
          description:
            "What to ask or tell Carmen — full request in plain language (Hebrew or English).",
        },
        context: {
          type: "string",
          description:
            "Optional extra context from Grok Bot: files read, investigation notes, constraints.",
        },
        conversation_id: {
          type: "string",
          description:
            "Optional UUID from a previous ask_carmen response — continues the same Carmen conversation.",
        },
        conversation_history: {
          type: "array",
          description:
            "Optional prior turns [{role,user|assistant,content}] when conversation_id is not yet known.",
          items: {
            type: "object",
            properties: {
              role: { type: "string", enum: ["user", "assistant"] },
              content: { type: "string" },
            },
            required: ["role", "content"],
          },
        },
      },
      required: ["message"],
      additionalProperties: false,
    },
  },
];
