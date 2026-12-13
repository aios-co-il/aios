import {
  brainConnections,
  brainModels,
  brainState,
  brainValues,
} from "./BrainSelector.test-fixture";
import { createHash } from "node:crypto";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import { BrainSelector } from "./BrainSelector";

stubRadixPointer();
Element.prototype.scrollIntoView = () => {};

beforeEach(() => {
  brainState.models = brainModels;
  brainState.connected = brainConnections[0];
  brainState.connLoading = false;
  brainState.allLoading = false;
  brainState.navigated.length = 0;
});

/** The markup without generated Radix ids. */
function html(el: Element) {
  return el.innerHTML.replace(/radix-:r\w+:/g, "radix-id");
}

function digest(el: Element) {
  return createHash("sha1").update(html(el)).digest("hex").slice(0, 12);
}

describe("BrainSelector characterization", () => {
  it("renders every value, connection, loading and showAll combination", () => {
    const rows: Array<string> = [];
    const loads = [
      [false, false],
      [true, false],
      [false, true],
    ];
    for (const value of brainValues) {
      for (const [c, connected] of brainConnections.entries()) {
        for (const [connLoading, allLoading] of loads) {
          for (const showAll of [false, true]) {
            brainState.connected = connected;
            brainState.connLoading = connLoading;
            brainState.allLoading = allLoading;
            const { container } = render(
              <BrainSelector
                value={value}
                onChange={() => {}}
                showAll={showAll}
              />,
            );
            rows.push(
              `${value}|c${c}|${+connLoading}${+allLoading}|${+showAll} ${digest(container)}`,
            );
            cleanup();
          }
        }
      }
    }
    expect(rows).toMatchSnapshot();
  });

  it("renders a warning and the open list", () => {
    brainState.connected = brainConnections[1];
    const { container } = render(
      <BrainSelector value="anthropic/claude-sonnet-4-6" onChange={() => {}} />,
    );
    expect(html(container)).toMatchSnapshot();
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
    expect(html(document.body)).toMatchSnapshot();
  });

  it("renders the all-catalog list and picks a model", () => {
    const onChange = vi.fn();
    render(<BrainSelector value={null} onChange={onChange} showAll />);
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
    expect(html(document.body)).toMatchSnapshot();
    fireEvent.click(screen.getByRole("option", { name: /GPT-5/ }));
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
    fireEvent.click(screen.getByRole("option", { name: /Claude Sonnet/ }));
    expect(onChange.mock.calls).toEqual([
      ["gpt5"],
      ["anthropic/claude-sonnet-4-6"],
    ]);
  });

  it("sends connect actions to the callback or to LLM settings", () => {
    brainState.connected = brainConnections[2];
    const onManageKeys = vi.fn();
    render(<BrainSelector value={null} onChange={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /חבר/ }));
    expect(brainState.navigated).toEqual(["/t/acme/llm-settings"]);
    cleanup();
    brainState.connected = brainConnections[1];
    render(
      <BrainSelector
        value="gpt5"
        onChange={() => {}}
        onManageKeys={onManageKeys}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "חבר מפתח API" }));
    expect(onManageKeys).toHaveBeenCalledTimes(1);
    expect(brainState.navigated).toHaveLength(1);
  });
});
