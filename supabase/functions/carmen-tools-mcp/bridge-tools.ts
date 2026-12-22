import type { BridgeToolDefinition } from "./bridge-schema.ts";

export const BRIDGE_TOOLS: Array<BridgeToolDefinition> = [
  {
    name: "bridge_send",
    description:
      "Leave a message for the other side of the Claude <-> Grok Bot bridge (Claude projects and the Grok Bot app). The sender is taken from the connector, the recipient is the other side.",
    inputSchema: {
      type: "object",
      required: ["body"],
      properties: {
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
      "Read and mark as read the unread bridge messages left for you by the other side (oldest first). Call it at the start of every turn.",
    inputSchema: {
      type: "object",
      properties: {
        limit: { type: "number", description: "1-50, default 20." },
      },
    },
  },
];
