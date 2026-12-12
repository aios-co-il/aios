// Answers, rows and request bodies for the github-agent characterization
// scenarios.

import type { Answer } from "./characterization-network.test-fixture.ts";

const Q = "agent_approval_queue";
const TOKEN = "POST rpc/github_agent_token";
const content = (c: string): Answer => ({
  s: 200,
  b: { choices: [{ message: { content: c } }] },
});

/** OpenAI answers. */
export const AI: Record<string, Answer> = {
  approve: content(
    'שלום {"response":"צריך תיקון","action_needed":"code_fix","action_details":{"f":1},"requires_approval":true,"severity":"high"} סוף',
  ),
  noApprove: content(
    '{"response":"הכל תקין","action_needed":"config_change","requires_approval":false}',
  ),
  plain: content("רק טקסט"),
  broken: content("{not json}"),
  bug: content(
    '```json\n{"diagnosis":"באג","is_bug":true,"severity":"high","fix_code":"x = 1;","file_path":"src/a.ts"}\n```',
  ),
  noFix: content('{"diagnosis":"לא באג","is_bug":false}'),
  empty: { s: 200, b: {} },
  down: { s: 503, b: "down" },
};

const ok = { s: 200, b: { sha: "s1", content: btoa("const a = 1;\n") } };
/** GitHub answers by call kind. */
export const GH: Record<string, Record<string, Answer>> = {
  ok: {
    "GET contents": ok,
    "GET ref": { s: 200, b: { object: { sha: "m1" } } },
    "POST refs": { s: 201, b: {} },
    "PUT contents": { s: 200, b: {} },
    "POST pulls": { s: 201, b: { html_url: "https://gh/pr/5", number: 5 } },
  },
  missing: { "GET contents": { s: 404, b: { message: "Not Found" } } },
  badB64: { "GET contents": { s: 200, b: { sha: "s1", content: "%%%" } } },
};

const approval = {
  id: "ap1",
  status: "approved",
  action_type: "code_fix",
  title: "תיקון",
  description: "desc",
  proposed_changes: { file_path: "src/a.ts", new_code: "const ä = 1;" },
};
/** The signed-in caller of the scenarios. */
export const USER_ID = "22222222-2222-4222-8222-222222222222";
/** The tenant of the scenarios. */
export const TENANT_ID = "11111111-1111-4111-8111-111111111111";
const membership = {
  "GET tenant_users": [{ user_id: USER_ID }],
  "POST rpc/is_super_admin": false,
};
const context = {
  "GET user_roles": [{ role: "admin" }, { role: "user" }],
  "GET user_permissions": [
    { module: "crm", can_access: true },
    { module: "ads", can_access: false },
  ],
  "GET profiles": { display_name: "דנה", email: "d@x.test" },
};

/** Table rows and the tenant's GitHub token. */
export const ROWS: Record<string, Record<string, unknown>> = {
  full: {
    [TOKEN]: "ghtok",
    [`GET ${Q}`]: approval,
    "GET agent_credentials": { metadata: { repo: "own/repo" } },
    ...context,
    ...membership,
  },
  noToken: {
    [TOKEN]: null,
    [`GET ${Q}`]: approval,
    ...context,
    ...membership,
  },
  noRepo: { [TOKEN]: "ghtok", [`GET ${Q}`]: approval, ...membership },
  rejectedRow: {
    [TOKEN]: "ghtok",
    [`GET ${Q}`]: { ...approval, action_type: "permission_change" },
    ...context,
    ...membership,
  },
  noChanges: {
    [TOKEN]: "ghtok",
    [`GET ${Q}`]: { ...approval, proposed_changes: { file_path: "a" } },
  },
  empty: {},
};

/** Failure sets: "METHOD path" keys that answer 400. */
export const FAILS: Array<Array<string>> = [
  [],
  [TOKEN],
  [`POST ${Q}`, "POST agent_action_log", `PATCH ${Q}`],
];

const T = { tenant_id: "11111111-1111-4111-8111-111111111111" };
/** Request bodies. */
export const BODIES: Array<unknown> = [
  { ...T, action: "chat_support", message: "לא עובד לי" },
  {
    ...T,
    action: "chat_support",
    message: "x",
    user_id: "77777777-7777-4777-8777-777777777777",
    conversation_id: "c1",
  },
  { ...T, action: "chat_support" },
  {
    ...T,
    action: "analyze_error",
    error: "TypeError: boom",
    file_path: "src/a.ts",
    stack_trace: "at a",
  },
  { ...T, action: "analyze_error", error: "e" },
  { ...T, action: "analyze_error" },
  { ...T, action: "fix_code", approval_id: "ap1" },
  { ...T, action: "fix_code" },
  { ...T, action: "check_permissions" },
  {
    ...T,
    action: "check_permissions",
    user_id: "77777777-7777-4777-8777-777777777777",
  },
  { ...T, action: "approve_action", approval_id: "ap1" },
  { ...T, action: "reject_action", approval_id: "ap1" },
  { ...T, action: "approve_action" },
  { ...T, action: "explode" },
  { action: "chat_support", message: "x" },
];
