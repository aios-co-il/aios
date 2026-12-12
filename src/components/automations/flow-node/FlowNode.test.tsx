/**
 * Characterization test of the flow canvas node, written on the single
 * FlowNode.tsx before it moved to flow-node/. It pins the HTML of every
 * step type, action type and configuration preview, the click handlers and
 * the action label table.
 */
import { createHash } from "node:crypto";
import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import "./flowNodeStubs.test-fixture";
import {
  ACTION_TYPE_LABELS,
  FlowNodeRF,
} from "@/components/automations/FlowNode";
import { nodeCases, type NodeCase } from "./flowNodeCases.test-fixture";

function hash(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function renderCase(item: NodeCase) {
  const calls: Array<string> = [];
  const data = {
    nodeData: item.node,
    onDelete: (id: string) => calls.push(`delete:${id}`),
    onSelect: (id: string) => calls.push(`select:${id}`),
    onDisconnect: item.withDisconnect
      ? (id: string) => calls.push(`disconnect:${id}`)
      : undefined,
  };
  const view = render(<FlowNodeRF data={data} selected={item.selected} />);
  const html = view.container.innerHTML;
  view.container.querySelectorAll("button").forEach((button) => {
    fireEvent.click(button);
  });
  const root = view.container.firstElementChild;
  if (root) {
    fireEvent.click(root);
  }
  view.unmount();
  return { html, calls };
}

describe("FlowNode (characterization)", () => {
  it("action label table, in order", () => {
    const entries = Object.entries(ACTION_TYPE_LABELS);
    expect({ count: entries.length, hash: hash(entries) }).toMatchSnapshot();
  });

  it("renders every node case", () => {
    const cases = nodeCases();
    const rows = cases.map(renderCase);
    expect({ count: rows.length, hash: hash(rows) }).toMatchSnapshot();
  });

  it("sample node HTML", () => {
    const cases = nodeCases();
    const picks = [0, 40, 90, 150, 200, cases.length - 1].map((i) =>
      renderCase(cases[i]),
    );
    expect(picks).toMatchSnapshot();
  });

  it("buttons do not select the node", () => {
    const onSelect = vi.fn();
    const onDelete = vi.fn();
    const view = render(
      <FlowNodeRF
        data={{
          nodeData: nodeCases()[1].node,
          onDelete,
          onSelect,
        }}
      />,
    );
    view.container
      .querySelectorAll("button")
      .forEach((b) => fireEvent.click(b));
    expect({
      select: onSelect.mock.calls,
      del: onDelete.mock.calls,
    }).toMatchSnapshot();
  });
});
