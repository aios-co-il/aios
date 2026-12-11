// Table rows, failure sets and tool calls for the collaboration-mcp
// characterization scenarios.

const A = "agent_collaboration_agents";
const T = "agent_collaboration_tasks";
const M = "agent_collaboration_messages";
const C = "agent_mcp_connections";

const task = { id: "k1", status: "claimed", assigned_to: "codex", title: "T" };
const agent = { id: "a1", agent_key: "codex", status: "online" };
const messages = [
  { id: "m1", body: "a", read_by: null },
  { id: "m2", body: "b", read_by: ["codex"] },
  { id: "m3", body: "c", read_by: ["cursor"] },
];

/** Connection rows for the bearer's tenant lookup. */
export const CONNECTIONS: Record<string, unknown> = {
  none: [],
  one: [{ tenant_id: "t1" }],
  same: [{ tenant_id: "t1" }, { tenant_id: "t1" }],
  two: [{ tenant_id: "t1" }, { tenant_id: "t2" }],
  nulls: [{ tenant_id: null }],
};

/** Table answers: every table has rows, or every table is empty. */
export const DATA: Record<string, Record<string, unknown>> = {
  ok: {
    [`POST ${A}`]: agent,
    [`GET ${A}`]: [agent, { ...agent, id: "a2", agent_key: "cursor" }],
    [`PATCH ${A}`]: [],
    [`POST ${T}`]: task,
    [`GET ${T}`]: [task],
    [`PATCH ${T}`]: task,
    [`POST ${M}`]: { id: "m9", body: "x" },
    [`GET ${M}`]: messages,
    [`PATCH ${M}`]: [],
  },
  empty: {},
};

/** Failure sets: lists of "METHOD table" keys that answer 400. */
export const FAILS: Array<Array<string>> = [
  [],
  [`POST ${A}`, `POST ${T}`, `POST ${M}`],
  [`PATCH ${T}`],
  [`GET ${A}`, `GET ${T}`, `GET ${M}`],
  [`PATCH ${A}`, `PATCH ${M}`],
];

export const CONN_KEY = `GET ${C}`;

const full = { pull_request_url: "https://gh/p/1", preview_url: "https://v" };

/** tools/call arguments, by tool name. */
export const CALLS: Array<[string, Record<string, unknown>]> = [
  ["register_agent", { agent: "Codex" }],
  ["register_agent", { agent: "bad agent!" }],
  [
    "register_agent",
    {
      agent: " cursor ",
      display_name: "C",
      capabilities: ["a", 1],
      status: "busy",
      metadata: { x: 1 },
    },
  ],
  ["register_agent", {}],
  ["list_agents", {}],
  ["create_task", { agent: "codex", title: "T" }],
  ["create_task", { agent: "codex", title: "  " }],
  [
    "create_task",
    {
      agent: "codex",
      title: " Fix ",
      description: "d",
      priority: "high",
      assigned_to: "Cursor",
      branch: "b",
      acceptance_criteria: ["a", 2],
      metadata: { m: 1 },
    },
  ],
  ["create_task", { agent: "codex", title: "T", assigned_to: "!!" }],
  ["list_tasks", {}],
  ["list_tasks", { status: "open", assigned_to: "Grok", limit: 500 }],
  ["list_tasks", { limit: "7" }],
  ["claim_task", { agent: "codex", task_id: "k1" }],
  ["claim_task", { agent: "x", task_id: "k1" }],
  ["update_task", { agent: "codex", task_id: "k1", status: "in_progress" }],
  [
    "update_task",
    {
      agent: "codex",
      task_id: "k1",
      status: "completed",
      message: "done",
      metadata: { r: 1 },
      ...full,
    },
  ],
  ["update_task", { agent: "codex", task_id: "k1", status: "cancelled" }],
  [
    "update_task",
    { agent: "codex", task_id: "k1", status: "review", message: "pr" },
  ],
  [
    "handoff_task",
    { from_agent: "codex", to_agent: "cursor", task_id: "k1", message: "m" },
  ],
  ["handoff_task", { from_agent: "codex", to_agent: "cursor", task_id: "k1" }],
  ["handoff_task", { from_agent: "codex", to_agent: "", task_id: "k1" }],
  ["send_message", { sender: "codex", body: "hi" }],
  [
    "send_message",
    {
      sender: "codex",
      recipient: "Cursor",
      body: " yo ",
      message_type: "note",
      metadata: { a: 1 },
      task_id: "k1",
    },
  ],
  ["send_message", { sender: "codex", body: " ", metadata: "s" }],
  ["send_message", { sender: "??", body: "x" }],
  ["get_messages", { agent: "codex" }],
  [
    "get_messages",
    { agent: "codex", since: "2026-12-01", task_id: "k1", limit: 3 },
  ],
  ["get_messages", { agent: "cursor", limit: 900 }],
  ["nope", {}],
];
