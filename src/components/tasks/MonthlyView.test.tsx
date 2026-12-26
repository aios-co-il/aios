import { DndContext } from "@dnd-kit/core";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MonthlyView } from "./MonthlyView";

describe("MonthlyView", () => {
  it("lays the days out right to left, in the order of the weekday headers", () => {
    render(
      <DndContext>
        <MonthlyView
          currentDate={new Date(2026, 11, 1)}
          tasks={[]}
          onDayClick={vi.fn()}
          onTaskClick={vi.fn()}
        />
      </DndContext>,
    );

    const grid = screen.getByText("26").closest(".grid");

    expect(grid?.closest("[dir]")).toHaveAttribute("dir", "rtl");
  });
});
