/** Characterization scenarios: a world, how the editor is opened, and moves. */
import type { Op } from "./flowEditorOps.test-fixture";
import type { FlowEditorWorld } from "./flowEditorWorld.test-fixture";

export interface FlowEditorCase {
  name: string;
  world: Partial<FlowEditorWorld>;
  props?: { automationId?: string; closes?: boolean; className?: string };
  params?: Record<string, string>;
  ops: Array<Op>;
}

const EDIT: Array<Op> = [
  ["select", 3],
  ["update", 3, { label: "חדש", action_type: "send_email" }],
  ["insert", 2],
  ["insertAdd", "switch"],
  ["insert", 0],
  ["insertCancel"],
  ["insert", 5],
  ["insertAdd", "delay"],
  ["connect", 2, 6, "true"],
  ["connect", 4, 7, "branch_ב"],
  ["connect", 5, 8, "loop_done"],
  ["connect", 6, 9, "error"],
  ["connect", 7, 10, "output"],
  ["connect", 8, 11, null],
  ["disconnect", 4],
  ["delete", 12],
  ["delete", 0],
  ["nodeSelect", 1],
  ["closePanel"],
  ["pane"],
];

const ADD_EACH: Array<Op> = [
  "condition",
  "action",
  "loop",
  "delay",
  "error_branch",
  "merge",
  "switch",
  "agent",
].map((type): Op => ["add", type]);

export const CASES: Array<FlowEditorCase> = [
  {
    name: "full flow, edit, rename, save",
    world: {},
    params: { automationId: "a-1" },
    ops: [...EDIT, ["rename", "אחרת"], ["save"], ["history"], ["manual"]],
  },
  {
    name: "new flow: trigger must be chosen, then grows",
    world: { steps: "none" },
    params: { automationId: "a-1" },
    ops: [
      ["save"],
      ["delete", 0],
      ...ADD_EACH,
      ["trigger"],
      ["trigger"],
      ["delete", 0],
      ...[0, 1, 2, 3, 8, 9, 10, 11].map((i): Op => [
        "update",
        i,
        { action_type: "lead_created" },
      ]),
      ["insert", 1],
      ["insertAdd", "merge"],
      ["save"],
      ["back"],
    ],
  },
  ...(["update", "delete", "insert"] as const).map((fail) => ({
    name: `save fails at ${fail}`,
    world: { fail },
    props: { automationId: "a-1", closes: true },
    ops: [["add", "code"], ["save"], ["back"]] as Array<Op>,
  })),
  ...([undefined, "toggle", "toggleEmpty"] as const).map((fail) => ({
    name: `toggle ${fail ?? "ok"}`,
    world: { fail },
    props: { automationId: "a-1", className: "x" },
    ops: [["toggle"], ["toggle"], ["back"]] as Array<Op>,
  })),
  {
    name: "shared mirror is read-only",
    world: { owner: "t-2" },
    params: { automationId: "a-1" },
    ops: [["toggle"], ["select", 1], ["history"], ["back"]],
  },
  {
    name: "not found",
    world: { automation: "none" },
    params: { automationId: "a-1" },
    ops: [["back"]],
  },
  {
    name: "automation fails to load",
    world: { automation: "error" },
    props: { closes: true },
    params: { automationId: "a-1" },
    ops: [["back"]],
  },
  {
    name: "steps fail to load",
    world: { steps: "error" },
    params: { automationId: "a-1" },
    ops: [["back"]],
  },
  { name: "no tenant", world: { tenantId: null }, params: {}, ops: [] },
  { name: "no automation id", world: {}, params: {}, ops: [["back"]] },
];
