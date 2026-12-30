import type { BridgeToolDefinition } from "./bridge-schema.ts";

export const BRIDGE_TOOLS: Array<BridgeToolDefinition> = [
  {
    name: "bridge_send",
    description:
      "Leave a message for another agent on the bridge between Claude projects, the Grok Bot app and Codex. The sender is taken from the connector; `to` names the recipient.",
    inputSchema: {
      type: "object",
      required: ["to", "body"],
      properties: {
        to: { type: "string", enum: ["claude", "grok", "codex"] },
        kind: {
          type: "string",
          enum: ["message", "task", "result"],
          description:
            "task = work for the other agent; result = its answer (set reply_to to the task id). Default message.",
        },
        body: {
          type: "string",
          description: "The message, up to 4000 characters.",
        },
        reply_to: {
          type: "string",
          description: "Id of the message this answers.",
        },
      },
    },
  },
  {
    name: "bridge_poll",
    description:
      "Read and mark as read the unread bridge messages left for you by the other agents (oldest first). Call it at the start of every turn.",
    inputSchema: {
      type: "object",
      properties: {
        limit: { type: "number", description: "1-50, default 20." },
      },
    },
  },
];
