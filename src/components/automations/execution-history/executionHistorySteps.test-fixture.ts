import { act, fireEvent } from "@testing-library/react";
import { vi } from "vitest";

export async function settle(ms = 10) {
  for (let i = 0; i < 6; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  }
}

export function html() {
  return document.body.innerHTML.replace(/:r[0-9a-z]+:/g, ":r:");
}

function buttons() {
  return Array.from(document.body.querySelectorAll("button"));
}

function byTitle(title: string) {
  return buttons().filter((b) => b.getAttribute("title") === title);
}

/** Expands every run, re-runs each, retries all failures, then refreshes. */
export async function walkPanel(steps: Array<string>) {
  const rows = buttons().filter((b) =>
    b.className.includes("flex-1 text-right"),
  );
  for (let i = 0; i < rows.length; i += 1) {
    const current = buttons().filter((b) =>
      b.className.includes("flex-1 text-right"),
    );
    fireEvent.click(current[i]);
    await settle();
    steps.push(html());
  }
  const reruns = byTitle("הרץ מחדש עם אותם נתונים").length;
  for (let i = 0; i < reruns; i += 1) {
    fireEvent.click(byTitle("הרץ מחדש עם אותם נתונים")[i]);
    steps.push(html());
    await settle();
    await settle(400);
    steps.push(html());
  }
  const retry = buttons().find((b) =>
    b.textContent?.includes("הרץ מחדש את כל"),
  );
  if (retry) {
    fireEvent.click(retry);
    steps.push(html());
    await settle();
    await settle(400);
    steps.push(html());
  }
  const refresh = buttons().find((b) => b.className.includes("h-8 w-8"));
  if (refresh) {
    fireEvent.click(refresh);
    await settle();
  }
  fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
  await settle();
}
