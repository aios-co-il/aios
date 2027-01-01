import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import assetLinks from "../../public/.well-known/assetlinks.json";
import PhoneRequest from "./PhoneRequest";

const ID = "6f1c2b9e-3d4a-4e5f-8a7b-1c2d3e4f5a6b";

/** Render the page at /phone/<id>. */
function renderAt(id: string) {
  return render(
    <MemoryRouter initialEntries={[`/phone/${id}`]}>
      <Routes>
        <Route path="/phone/:id" element={<PhoneRequest />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("PhoneRequest page", () => {
  it("opens the request in each app that assetlinks.json names", () => {
    renderAt(ID);
    const links = screen
      .getAllByRole("link")
      .map((link) => link.getAttribute("href") ?? "");
    expect(links).toHaveLength(assetLinks.length);
    for (const { target } of assetLinks) {
      const link = links.find((href) =>
        href.includes(`;package=${target.package_name};`),
      );
      expect(link).toContain(`/phone/${ID}#Intent;scheme=https;`);
    }
  });

  it("puts no link on the page for an id that isn't one", () => {
    renderAt("nope;package=evil");
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.getByText("קישור לא תקין")).toBeTruthy();
  });
});
