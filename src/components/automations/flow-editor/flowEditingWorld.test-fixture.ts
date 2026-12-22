/**
 * Seeded graphs for useFlowEditing's characterization test: node maps, edges
 * and the pending insert-between, plus a fake graph whose setters apply
 * updaters and log every call.
 */
import type { FlowNodeData } from "../FlowNode";
import type { FlowGraph } from "./useFlowGraph";

export function rng(seed: number): () => number {
  let s = Math.imul(seed + 1, 2654435761) >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

export function pick<T>(r: () => number, items: ReadonlyArray<T>): T {
  return items[Math.floor(r() * items.length)];
}

const TYPES = ["trigger", "action", "condition", "switch", "loop", "delay"];
const HANDLES = [null, "output", "true", "false", "case-1", "error", "loop"];

function node(r: () => number, i: number): FlowNodeData {
  return {
    id: `n${i}`,
    step_type: pick(r, TYPES),
    action_type: pick(r, [null, "send_email"]),
    configuration: {},
    position_x: Math.floor(r() * 800),
    position_y: Math.floor(r() * 600),
    sort_order: Math.floor(r() * 10),
    parent_step_id: i > 0 ? `n${Math.floor(r() * i)}` : null,
    condition_branch: pick(r, [null, "true", "false"]),
  } as unknown as FlowNodeData;
}

function apply<T>(prev: T, next: T | ((p: T) => T)): T {
  return typeof next === "function" ? (next as (p: T) => T)(prev) : next;
}

/** A fake graph for one seed, with a log of every setter call. */
export function fakeGraph(r: () => number, log: Array<unknown>) {
  const count = Math.floor(r() * 5);
  const state = {
    nodes: Object.fromEntries(
      Array.from({ length: count }, (_, i) => [`n${i}`, node(r, i)]),
    ) as Record<string, FlowNodeData>,
    edges: Array.from({ length: Math.floor(r() * 4) }, () => ({
      id: "e",
      source: `n${Math.floor(r() * (count + 1))}`,
      target: `n${Math.floor(r() * (count + 1))}`,
      sourceHandle: pick(r, HANDLES),
    })),
  };
  const graph = {
    insertBetween:
      r() < 0.6
        ? {
            sourceId: `n${Math.floor(r() * (count + 1))}`,
            targetId: `n${Math.floor(r() * (count + 1))}`,
          }
        : null,
    setInsertBetween: (v: unknown) => log.push(["setInsertBetween", v]),
    nodeDataMap: state.nodes,
    setNodeDataMap: (v: unknown) => {
      state.nodes = apply(state.nodes, v as never);
      log.push(["setNodeDataMap", state.nodes]);
    },
    rfEdges: state.edges,
    setRfEdges: (v: unknown) => {
      state.edges = apply(state.edges, v as never);
      log.push(["setRfEdges", state.edges]);
    },
    syncRFNodes: (m: unknown) => log.push(["syncRFNodes", m]),
    handleInsertBetween: () => {},
    setSelectedNodeId: (id: unknown) => log.push(["select", id]),
  };
  return graph as unknown as FlowGraph;
}

/** A canvas connection drawn between two seeded nodes. */
export function connection(r: () => number) {
  return {
    source: `n${Math.floor(r() * 4)}`,
    target: pick(r, ["n0", "n1", "n3", ""]),
    sourceHandle: pick(r, HANDLES),
    targetHandle: "input",
  };
}

export { HANDLES, TYPES };
