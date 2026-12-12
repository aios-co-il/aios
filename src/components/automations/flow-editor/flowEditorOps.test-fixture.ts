/**
 * The moves a characterization scenario makes on the flow editor: calls the
 * callbacks React Flow and the panels received, or clicks the top bar.
 */
import { act, fireEvent, screen } from "@testing-library/react";
import { ui } from "./flowEditorStubs.test-fixture";

export type Op = [string, ...Array<unknown>];

function nodeId(index: unknown): string {
  const nodes = ui.rf.nodes ?? [];
  return nodes[Number(index) % Math.max(nodes.length, 1)]?.id ?? "none";
}

function edge(index: unknown) {
  const edges = ui.rf.edges ?? [];
  return edges[Number(index) % Math.max(edges.length, 1)];
}

function click(name: string) {
  const button = screen.queryByRole("button", { name });
  if (button) {
    fireEvent.click(button);
  }
}

function lastMenu(label?: string) {
  return [...ui.menus].reverse().find((m) => m.label === label);
}

const moves: Record<string, (...args: Array<unknown>) => void> = {
  add: (type) => lastMenu()?.onAdd(String(type)),
  trigger: () => click("+ טריגר"),
  insert: (i) => edge(i)?.data.onInsert(edge(i).source, edge(i).target),
  insertAdd: (type) => lastMenu("הוסף באמצע")?.onAdd(String(type)),
  insertCancel: () => click("ביטול"),
  connect: (s, t, handle) =>
    ui.rf.onConnect?.({
      source: nodeId(s),
      target: nodeId(t),
      sourceHandle: handle ?? null,
      targetHandle: "input",
    }),
  delete: (i) => {
    const id = nodeId(i);
    ui.rf.nodes?.find((n) => n.id === id)?.data.onDelete(id);
  },
  disconnect: (i) => {
    const id = nodeId(i);
    ui.rf.nodes?.find((n) => n.id === id)?.data.onDisconnect?.(id);
  },
  select: (i) => ui.rf.onNodeClick?.(null, { id: nodeId(i) }),
  nodeSelect: (i) => {
    const id = nodeId(i);
    ui.rf.nodes?.find((n) => n.id === id)?.data.onSelect(id);
  },
  update: (i, updates) => ui.panel.onUpdate?.(nodeId(i), updates as object),
  closePanel: () => ui.panel.onClose?.(),
  pane: () => ui.rf.onPaneClick?.(),
  rename: (name) =>
    fireEvent.change(screen.getByPlaceholderText("שם האוטומציה"), {
      target: { value: name },
    }),
  toggle: () => {
    const toggle = screen.queryByRole("switch");
    if (toggle) {
      fireEvent.click(toggle);
    }
  },
  save: () => click("שמור"),
  history: () => click("היסטוריה"),
  manual: () => click("הפעל ידנית"),
  back: () => {
    for (const name of ["סגירה", "אוטומציות", "חזרה לרשימת אוטומציות"]) {
      click(name);
    }
  },
};

/** Lets the fake queries answer and React apply their results. */
export async function settle() {
  await act(async () => {
    for (let i = 0; i < 8; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  });
}

/** Runs one move inside act, then settles. */
export async function play(op: Op) {
  const [name, ...args] = op;
  await act(async () => {
    moves[name](...args);
  });
  await settle();
}
