/** Renders one seeded StepConfigPanel, edits every field, clicks every button and records it all. */
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from "@testing-library/react";
import { createElement } from "react";
import { expect, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { StepConfigPanel } from "../../StepConfigPanel";
import { log, scenario, world } from "./panelWorld.test-fixture";

function inputValue(element: Element, index: number): string {
  const type = element.getAttribute("type");
  if (type === "number") {
    return index % 2 ? "" : `1${index}`;
  }
  if (type === "time") {
    return "10:45";
  }
  return element.tagName === "TEXTAREA" ? `a${index}\n b \n\nc` : `v${index}`;
}

export async function runSeed(seed: number, lines: Array<string>) {
  const s = scenario(seed);
  world.tenantId = s.tenantId;
  log.length = 0;
  const onUpdate = vi.fn((...args: Array<unknown>) =>
    log.push(`update ${JSON.stringify(args)}`),
  );
  const onClose = vi.fn(() => log.push("close"));
  const node = seed % 97 === 0 ? null : s.node;
  const { container } = render(
    withTestQuery(
      createElement(StepConfigPanel, {
        node,
        open: seed % 5 !== 0,
        onClose,
        onUpdate,
        allNodes: s.allNodes,
        automationId: s.automationId,
        automationName: s.automationName,
      }),
    ),
  );
  if (node?.action_type === "inbound_webhook_lead" && s.tenantId) {
    await waitFor(() =>
      expect(container.querySelector('[data-item="c-1"]')).not.toBeNull(),
    );
  }
  lines.push(`#${seed} ${container.innerHTML}`);
  container
    .querySelectorAll("input:not([readonly]), textarea")
    .forEach((element, index) => {
      fireEvent.change(element, {
        target: { value: inputValue(element, index) },
      });
    });
  for (const button of Array.from(container.querySelectorAll("button"))) {
    await act(async () => {
      fireEvent.click(button);
    });
  }
  lines.push(`after ${container.innerHTML}`, ...log);
  cleanup();
}

/** Makes crypto.getRandomValues fill a fixed byte sequence; returns the restore. */
export function pinRandomBytes(): () => void {
  let counter = 0;
  const spy = vi
    .spyOn(crypto, "getRandomValues")
    .mockImplementation(<T extends ArrayBufferView | null>(array: T): T => {
      const bytes = array as unknown as Uint8Array;
      for (let i = 0; i < bytes.length; i++) {
        bytes[i] = (counter++ * 37) & 255;
      }
      return array;
    });
  return () => spy.mockRestore();
}
