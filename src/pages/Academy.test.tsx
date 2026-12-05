import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { ACADEMY_LESSONS } from "@/components/Landing/academyLessons";
import Academy from "./Academy";
import AcademyLesson from "./AcademyLesson";

/** The two academy pages, opened at `path`. */
function renderAcademy(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/academy" element={<Academy />} />
        <Route path="/academy/:slug" element={<AcademyLesson />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Academy", () => {
  beforeAll(() => {
    // jsdom has neither; Reveal and usePageScroll call them.
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    vi.stubGlobal("scrollTo", vi.fn());
  });

  it("opens a lesson's video and article from the list", async () => {
    const user = userEvent.setup();
    const [lesson] = ACADEMY_LESSONS;
    renderAcademy("/academy");

    await user.click(
      screen.getByRole("link", { name: new RegExp(lesson.title) }),
    );

    expect(
      screen.getByLabelText(`סרטון השיעור: ${lesson.title}`),
    ).toBeInTheDocument();
    expect(screen.getByText(lesson.action)).toBeInTheDocument();
    expect(document.title).toBe(`${lesson.title} | AIOS`);
  });

  it("sends an unknown lesson address back to the list", () => {
    renderAcademy("/academy/no-such-lesson");

    expect(
      screen.getByRole("heading", { level: 1, name: /שיווק ומכירות/ }),
    ).toBeInTheDocument();
  });
});
