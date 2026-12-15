import type { GraphifyEdge, GraphifyNode } from "../hooks/useGraphify";

/** A node with its position and velocity in the simulation. */
export type SimNode = GraphifyNode & {
  x: number;
  y: number;
  vx: number;
  vy: number;
};

const W = 1000;
const H = 700;

/** Seeds the nodes on a phyllotaxis spiral for stable, overlap-free starting positions. */
function seedNodes(nodes: Array<GraphifyNode>): Array<SimNode> {
  return nodes.map((n, i) => {
    const r = 14 * Math.sqrt(i + 1);
    const a = i * 2.399963;
    return {
      ...n,
      x: W / 2 + r * Math.cos(a),
      y: H / 2 + r * Math.sin(a),
      vx: 0,
      vy: 0,
    };
  });
}

/** Pushes close nodes apart (sampled for large graphs to stay O(n·k)). */
function repel(sim: Array<SimNode>, alpha: number) {
  for (let i = 0; i < sim.length; i++) {
    const a = sim[i];
    const step = sim.length > 200 ? 3 : 1;
    for (let j = i + 1; j < sim.length; j += step) {
      const b = sim[j];
      let dx = a.x - b.x,
        dy = a.y - b.y;
      let d2 = dx * dx + dy * dy;
      if (d2 < 1) {
        dx = Math.random() - 0.5;
        dy = Math.random() - 0.5;
        d2 = 1;
      }
      if (d2 > 40000) {
        continue;
      }
      const f = (900 * alpha) / d2;
      a.vx += dx * f;
      a.vy += dy * f;
      b.vx -= dx * f;
      b.vy -= dy * f;
    }
  }
}

/** Pulls linked nodes toward a rest length of 60. */
function pull(
  sim: Array<SimNode>,
  links: Array<{ s: number; t: number }>,
  alpha: number,
) {
  for (const { s, t } of links) {
    const a = sim[s],
      b = sim[t];
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    const f = ((d - 60) / d) * 0.04 * alpha;
    a.vx += dx * f;
    a.vy += dy * f;
    b.vx -= dx * f;
    b.vy -= dy * f;
  }
}

/** Applies gravity toward the center and moves every node. */
function integrate(sim: Array<SimNode>, alpha: number) {
  for (const n of sim) {
    n.vx += (W / 2 - n.x) * 0.002 * alpha;
    n.vy += (H / 2 - n.y) * 0.002 * alpha;
    n.x += n.vx *= 0.85;
    n.y += n.vy *= 0.85;
  }
}

/**
 * Dependency-free force layout: runs a bounded number of ticks off-screen.
 * Good for up to ~400 nodes.
 */
export function runForceLayout(
  nodes: Array<GraphifyNode>,
  edges: Array<GraphifyEdge>,
  nodeIndex: Map<string, number>,
): Array<SimNode> {
  const sim = seedNodes(nodes);
  const links = edges
    .map((e) => ({ s: nodeIndex.get(e.source), t: nodeIndex.get(e.target) }))
    .filter(
      (l): l is { s: number; t: number } =>
        l.s !== undefined && l.t !== undefined,
    );
  const ticks = Math.min(150, 4000 / Math.max(nodes.length, 1) + 60);
  for (let tick = 0; tick < ticks; tick++) {
    const alpha = 1 - tick / ticks;
    repel(sim, alpha);
    pull(sim, links, alpha);
    integrate(sim, alpha);
  }
  return sim;
}

/** The view box that fits every node with some padding. */
export function fitViewBox(sim: Array<SimNode>): string {
  const xs = sim.map((n) => n.x),
    ys = sim.map((n) => n.y);
  const pad = 60;
  const minX = Math.min(...xs) - pad,
    maxX = Math.max(...xs) + pad;
  const minY = Math.min(...ys) - pad,
    maxY = Math.max(...ys) + pad;
  return `${minX} ${minY} ${maxX - minX} ${maxY - minY}`;
}
