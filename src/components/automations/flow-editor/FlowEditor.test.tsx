/**
 * Characterization test of the flow editor, written on the single-file
 * component before it moved to flow-editor/. Each scenario plays moves on the
 * editor and hashes every rendered step (HTML, React Flow nodes and edges);
 * the snapshot keeps that hash plus every database call, toast and navigation.
 */
import { createHash } from "node:crypto";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { plain, ui } from "./flowEditorStubs.test-fixture";
import FlowEditor from "@/components/automations/FlowEditor";
import { CASES } from "./flowEditorCases.test-fixture";
import { play, settle } from "./flowEditorOps.test-fixture";
import { log, world } from "./flowEditorWorld.test-fixture";

function html() {
  return document.body.innerHTML
    .replace(/radix-:r[0-9a-z]+:/g, "radix-id")
    .replace(/:r[0-9a-z]+:/g, ":rid:");
}

function graph() {
  return plain({ nodes: ui.rf.nodes, edges: ui.rf.edges, panel: ui.panel });
}

let uuid = 0;
beforeEach(() => {
  uuid = 0;
  vi.spyOn(crypto, "randomUUID").mockImplementation(
    () => `00000000-0000-4000-8000-${String(++uuid).padStart(12, "0")}`,
  );
  vi.spyOn(Date, "now").mockReturnValue(1_765_500_000_000);
  vi.spyOn(console, "error").mockImplementation((...args) => {
    log.push(`console.error ${plain(args)}`);
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("FlowEditor (characterization)", () => {
  for (const testCase of CASES) {
    it(testCase.name, async () => {
      world.current = {
        tenantId: "t-1",
        owner: "t-1",
        automation: "row",
        steps: "full",
        ...testCase.world,
      };
      log.length = 0;
      ui.rf = {};
      ui.menus = [];
      ui.panel = {};
      ui.params = testCase.params ?? {};
      const props = testCase.props ?? {};
      const steps: Array<string> = [];
      await act(async () => {
        render(
          withTestQuery(
            <FlowEditor
              automationId={props.automationId}
              className={props.className}
              onClose={props.closes ? () => log.push("closed") : undefined}
            />,
          ),
        );
      });
      await settle();
      steps.push(html(), graph());
      for (const op of testCase.ops) {
        await play(op);
        steps.push(`${plain(op)}`, html(), graph());
      }
      const hash = createHash("sha256")
        .update(JSON.stringify(steps))
        .digest("hex");
      expect({ hash, log: [...log] }).toMatchSnapshot();
    });
  }
});
