const ATTACHMENTS_SCHEMA = {
  type: "array",
  description:
    "Files to show under the message, each uploaded first with upload_aios_file: [{ path, name }].",
  items: {
    type: "object",
    properties: { path: { type: "string" }, name: { type: "string" } },
    required: ["path"],
  },
};

export const TOOLS = [
  {
    name: "reply_to_aios_session",
    description:
      "Deliver a finished answer into the AIOS Carmen conversation that dispatched this agent. " +
      "Writes directly to the Command Center thread. Do not call ask_carmen or ask_cursor to deliver the answer.",
    inputSchema: {
      type: "object",
      properties: {
        conversation_id: { type: "string" },
        session_id: { type: "string" },
        tenant_id: { type: "string" },
        origin: {
          type: "string",
          description: "cursor | grok | codex | claude | chatgpt | parliament",
        },
        content: {
          type: "string",
          description: "Full answer to show David in Carmen's chat.",
        },
        idempotency_key: { type: "string" },
        parliament_round: { type: "number" },
        attachments: ATTACHMENTS_SCHEMA,
      },
      required: ["conversation_id", "content"],
    },
  },
  {
    name: "upload_aios_file",
    description:
      "Get a link to upload one file you made (image, video, audio, document) into this AIOS conversation. " +
      "PUT the file bytes to upload_url with its Content-Type header, then name the returned path in " +
      "attachments of reply_to_aios_session.",
    inputSchema: {
      type: "object",
      properties: {
        conversation_id: { type: "string" },
        session_id: { type: "string" },
        file_name: { type: "string" },
      },
      required: ["conversation_id", "session_id", "file_name"],
    },
  },
  {
    name: "publish_aios_progress",
    description:
      "Post a short progress note into the AIOS conversation without closing the turn.",
    inputSchema: {
      type: "object",
      properties: {
        conversation_id: { type: "string" },
        session_id: { type: "string" },
        tenant_id: { type: "string" },
        origin: { type: "string" },
        content: { type: "string" },
      },
      required: ["conversation_id", "content"],
    },
  },
  {
    name: "request_aios_approval",
    description:
      "Ask David to approve a write action (PR merge, deploy, prod data change). Does not execute the action.",
    inputSchema: {
      type: "object",
      properties: {
        conversation_id: { type: "string" },
        session_id: { type: "string" },
        tenant_id: { type: "string" },
        origin: { type: "string" },
        content: {
          type: "string",
          description: "What needs approval and why.",
        },
      },
      required: ["conversation_id", "content"],
    },
  },
];
