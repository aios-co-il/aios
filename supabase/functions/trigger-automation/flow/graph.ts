/** One edge from a flow step to a child step, labelled by the parent's branch handle. */
export type StepEdge = { targetId: string; sourceHandle: string | null };

/** A flow's steps by id, their child edges, and the order Kahn's algorithm runs them in. */
export type FlowGraph = {
  stepMap: Record<string, any>;
  outEdges: Record<string, Array<StepEdge>>;
  topoOrder: Array<string>;
};

/**
 * Builds the DAG of a flow from each step's `parent_step_id` and orders it
 * topologically (Kahn's algorithm); a step whose parent is missing is a root.
 */
export function buildFlowGraph(flowSteps: Array<any> | null): FlowGraph {
  const outEdges: Record<string, Array<StepEdge>> = {};
  const inDegree: Record<string, number> = {};
  const stepMap: Record<string, any> = {};

  for (const s of flowSteps || []) {
    stepMap[s.id] = s;
    outEdges[s.id] = outEdges[s.id] || [];
    inDegree[s.id] = inDegree[s.id] || 0;
  }
  for (const s of flowSteps || []) {
    if (s.parent_step_id && stepMap[s.parent_step_id]) {
      outEdges[s.parent_step_id].push({
        targetId: s.id,
        sourceHandle: s.condition_branch || null,
      });
      inDegree[s.id] = (inDegree[s.id] || 0) + 1;
    }
  }

  const topoQueue: Array<string> = Object.keys(stepMap).filter(
    (id) => (inDegree[id] || 0) === 0,
  );
  const topoOrder: Array<string> = [];
  const tempDeg = { ...inDegree };
  while (topoQueue.length > 0) {
    const cur = topoQueue.shift()!;
    topoOrder.push(cur);
    for (const edge of outEdges[cur] || []) {
      tempDeg[edge.targetId] = (tempDeg[edge.targetId] || 1) - 1;
      if (tempDeg[edge.targetId] === 0) {
        topoQueue.push(edge.targetId);
      }
    }
  }
  return { stepMap, outEdges, topoOrder };
}
