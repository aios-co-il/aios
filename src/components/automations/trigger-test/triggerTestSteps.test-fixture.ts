/**
 * The walk each characterization case makes through the trigger test panel:
 * pick an existing record, type in every field, pick every select option,
 * run, and open the raw result. `html()` is pushed after each move.
 */
import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

export function html() {
  return document.body.innerHTML
    .replace(/radix-:r[0-9a-z]+:/g, "radix-id")
    .replace(/:r[0-9a-z]+:/g, ":rid:");
}

export async function settle() {
  await act(async () => {
    for (let i = 0; i < 6; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  });
}

type User = ReturnType<typeof userEvent.setup>;

async function clickText(user: User, name: string) {
  const button = screen.queryByRole("button", { name });
  if (button) {
    await user.click(button);
    await settle();
  }
}

async function pickRecords(user: User, steps: Array<string>) {
  if (!screen.queryByRole("button", { name: "בחר מהמערכת" })) {
    return;
  }
  await clickText(user, "בחר מהמערכת");
  steps.push(html());
  const search = screen.getByPlaceholderText(/^חפש/);
  fireEvent.change(search, { target: { value: "ד" } });
  await settle();
  steps.push(html());
  const rows = document.querySelectorAll("button.w-full.text-right");
  for (const row of Array.from(rows).reverse()) {
    await user.click(row as HTMLElement);
    steps.push(html());
    // Runs with the picked record alone, so its fallbacks reach the call.
    await clickText(user, "הרץ בדיקה");
  }
  await clickText(user, "הזן ידנית");
  steps.push(html());
}

async function fillFields(user: User, steps: Array<string>) {
  const boxes = Array.from(
    document.querySelectorAll("input:not([placeholder^='חפש']), textarea"),
  ) as Array<HTMLInputElement>;
  for (const [i, box] of boxes.entries()) {
    const json = box.getAttribute("dir") === "ltr";
    for (const value of json ? ["{bad", '{"a":1,"b":[2]}'] : [`ערך ${i}`]) {
      fireEvent.change(box, { target: { value } });
      steps.push(html());
    }
  }
  for (const [i] of screen.queryAllByRole("combobox").entries()) {
    await user.click(screen.queryAllByRole("combobox")[i]);
    const options = screen.queryAllByRole("option");
    if (options.length) {
      await user.click(options[options.length - 1]);
    }
    await settle();
    steps.push(html());
  }
}

/** Walks the panel once and returns the HTML after every move. */
export async function walkPanel(steps: Array<string>) {
  const user = userEvent.setup();
  await pickRecords(user, steps);
  await fillFields(user, steps);
  await clickText(user, "הרץ בדיקה");
  steps.push(html());
  await clickText(user, "תוצאה גולמית");
  steps.push(html());
  await clickText(user, "הרץ בדיקה");
  steps.push(html());
  await clickText(user, "תוצאה גולמית");
  steps.push(html());
}
