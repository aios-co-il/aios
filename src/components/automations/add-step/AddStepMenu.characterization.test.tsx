/**
 * Characterization of AddStepMenu: the menu is rendered with a plain
 * stand-in for the dropdown and each label, every item is clicked, and the
 * markup and onAdd calls fold into one digest. Pinned on the single-file menu
 * before it was split.
 */
import { createHash } from "node:crypto";
import type { ReactNode } from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AddStepMenu } from "../AddStepMenu";

const DIGEST =
  "fd3349e98afff789940c45a8ab6483a4152ba9cdd27706d412f214e553efe394";

vi.mock("@/components/ui/dropdown-menu", () => {
  function Part({
    children,
    className,
    onClick,
  }: {
    children?: ReactNode;
    className?: string;
    onClick?: () => void;
  }) {
    return (
      <div className={className} onClick={onClick} data-part="">
        {children}
      </div>
    );
  }
  return {
    DropdownMenu: Part,
    DropdownMenuContent: Part,
    DropdownMenuItem: ({
      children,
      className,
      onClick,
    }: {
      children?: ReactNode;
      className?: string;
      onClick?: () => void;
    }) => (
      <div role="menuitem" className={className} onClick={onClick}>
        {children}
      </div>
    ),
    DropdownMenuLabel: Part,
    DropdownMenuSeparator: () => <hr />,
    DropdownMenuTrigger: Part,
  };
});

describe("AddStepMenu", () => {
  it("keeps its items, order and onAdd calls", () => {
    const lines: Array<string> = [];
    for (const label of [undefined, "", "הוסף אחרי"]) {
      const onAdd = vi.fn();
      const { container } = render(<AddStepMenu onAdd={onAdd} label={label} />);
      const markup = container.innerHTML;
      container
        .querySelectorAll('[role="menuitem"]')
        .forEach((item) => fireEvent.click(item));
      lines.push(JSON.stringify({ label, markup, calls: onAdd.mock.calls }));
      cleanup();
    }
    const digest = createHash("sha256").update(lines.join("\n")).digest("hex");
    expect(digest).toBe(DIGEST);
  });
});
