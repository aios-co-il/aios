import { styleState } from "./CarmenStylePicker.test-fixture";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { CarmenStylePicker } from "./CarmenStylePicker";

beforeEach(() => {
  styleState.style = "orbs";
  styleState.isOwner = true;
  styleState.isSuperAdmin = false;
  styleState.saving = false;
  styleState.saved = [];
});

const STYLES = ["orbs", "minime", "character"];
const KEYS = ["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft", "Enter"];

describe("CarmenStylePicker characterization", () => {
  it("renders each style for an owner", () => {
    for (const style of STYLES) {
      styleState.style = style;
      const { container } = render(<CarmenStylePicker />);
      expect(container.innerHTML).toMatchSnapshot(style);
      cleanup();
    }
  });

  it("clicks and arrow keys across roles, saving and styles", () => {
    const rows: Array<string> = [];
    const roles = [
      [true, false],
      [false, true],
      [false, false],
    ];
    for (const style of STYLES) {
      for (const [isOwner, isSuperAdmin] of roles) {
        for (const saving of [false, true]) {
          Object.assign(styleState, { style, isOwner, isSuperAdmin, saving });
          styleState.saved = [];
          const { container } = render(<CarmenStylePicker />);
          const html = createHash("sha1")
            .update(container.innerHTML)
            .digest("hex")
            .slice(0, 12);
          for (const radio of screen.getAllByRole("radio")) {
            fireEvent.click(radio);
          }
          const focus: Array<string | null> = [];
          for (const key of KEYS) {
            fireEvent.keyDown(screen.getByRole("radiogroup"), { key });
            focus.push(
              (document.activeElement as HTMLElement | null)?.dataset.style ??
                null,
            );
          }
          rows.push(
            `${style}|${+isOwner}${+isSuperAdmin}|${+saving} ${html} saved=${styleState.saved.join(",")} focus=${focus.join(",")}`,
          );
          cleanup();
        }
      }
    }
    expect(rows).toMatchSnapshot();
  });
});
