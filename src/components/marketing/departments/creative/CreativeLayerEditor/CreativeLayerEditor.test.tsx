import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import type { CreativeVariation } from "../types";
import { CreativeLayerEditor } from "./CreativeLayerEditor";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const VARIATION: CreativeVariation = {
  id: "v1",
  name: "וריאציה",
  imageUrl: "https://example.test/a.png",
  format: "1:1",
  comments: [],
  createdAt: "2026-12-11T00:00:00.000Z",
  layers: [
    {
      id: "headline",
      type: "text",
      x: 10,
      y: 10,
      width: 50,
      height: 10,
      text: "כותרת",
    },
  ],
} as CreativeVariation;

/** The editor with its variation held in state, the way the creative department uses it. */
function Harness() {
  const [variation, setVariation] = useState(VARIATION);
  return (
    <CreativeLayerEditor
      variation={variation}
      onChange={setVariation}
      onSave={() => Promise.resolve()}
    />
  );
}

describe("CreativeLayerEditor", () => {
  it("starts read-only and enters edit mode on double-click", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    expect(screen.getByText("לחץ לעריכה")).toBeTruthy();
    expect(screen.queryByText("עריכת קריאייטיב")).toBeNull();

    await user.dblClick(screen.getByText("כותרת"));

    expect(screen.getByText("עריכת קריאייטיב")).toBeTruthy();
    expect(screen.getByDisplayValue("כותרת")).toBeTruthy();
  });

  it("adds a text layer from the toolbar and lists it", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.dblClick(screen.getByText("כותרת"));

    await user.click(screen.getByRole("button", { name: "שכבת טקסט" }));

    expect(screen.getAllByDisplayValue("טקסט חדש").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "מחק שכבה 2" })).toBeTruthy();
  });

  it("removes all text layers but keeps the image", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.dblClick(screen.getByText("כותרת"));
    await user.click(screen.getByRole("button", { name: "שכבות" }));

    await user.click(screen.getByRole("button", { name: "מחק הכל" }));

    expect(screen.queryByDisplayValue("כותרת")).toBeNull();
    expect(screen.getByAltText("וריאציה")).toBeTruthy();
  });
});
