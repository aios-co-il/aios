import {
  TEAM_MEMORY_SCOPES,
  type TeamMemoryToolDefinition,
} from "./team-memory-schema.ts";

export const TEAM_MEMORY_TOOLS: Array<TeamMemoryToolDefinition> = [
  {
    name: "team_memory_read",
    description:
      "Read live shared team memory items for the authenticated owner, optionally filtered by scope, key, or text query. `omitted` counts items left out because the answer was too long: narrow it with a filter.",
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
      "Write or update a shared team memory item for the authenticated owner (short=36h, medium=30d, long=permanent). When it says the memory is full, close what is finished with team_memory_finish. Work that is open goes under the key open.<subject> with scope medium: what it is, who has it, what it waits for, a link. What is new in the last Production release goes under release.latest with scope medium, rewritten after each release. What a WhatsApp round found goes under daily.whatsapp with scope short, opened with the hour checked, also when nothing is waiting.",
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
    name: "team_memory_finish",
    description:
      "Close work for every agent the moment it is finished or found already finished: removes the open.<subject> item and keeps its outcome under done.<subject> for 36 hours.",
    inputSchema: {
      type: "object",
      required: ["key", "outcome"],
      properties: {
        key: {
          type: "string",
          description: "The subject, with or without open.",
        },
        outcome: {
          type: "string",
          description: "What came of it, with a link",
        },
      },
    },
  },
  {
    name: "team_brief",
    description:
      "Return the authenticated owner's last Production release, open work, work finished in the last 36 hours, standing rules (long scope) and the latest medium and short shared memory items. Open items say where to look: check the live source before reporting one. stale_open is work nobody updated for days: look it up, close what is finished with team_memory_finish and write again what is still open. A content that ends in … is cut: team_memory_read with its key gives all of it.",
    inputSchema: { type: "object", properties: {} },
  },
];
