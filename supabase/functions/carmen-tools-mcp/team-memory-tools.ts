import {
  TEAM_MEMORY_SCOPES,
  type TeamMemoryToolDefinition,
} from "./team-memory-schema.ts";

export const TEAM_MEMORY_TOOLS: Array<TeamMemoryToolDefinition> = [
  {
    name: "team_memory_read",
    description:
      "Read live shared team memory items for the authenticated owner, optionally filtered by scope, key, or text query.",
    inputSchema: {
      type: "object",
      properties: {
        scope: { type: "string", enum: [...TEAM_MEMORY_SCOPES] },
        key: { type: "string" },
        query: { type: "string" },
      },
    },
  },
  {
    name: "team_memory_write",
    description:
      "Write or update a shared team memory item for the authenticated owner (short=36h, medium=30d, long=permanent; max 60 live items).",
    inputSchema: {
      type: "object",
      required: ["scope", "key", "content"],
      properties: {
        scope: { type: "string", enum: [...TEAM_MEMORY_SCOPES] },
        key: { type: "string" },
        content: { type: "string" },
      },
    },
  },
  {
    name: "team_brief",
    description:
      "Return the authenticated owner's standing rules (long scope) plus the latest medium and short shared memory items.",
    inputSchema: { type: "object", properties: {} },
  },
];
