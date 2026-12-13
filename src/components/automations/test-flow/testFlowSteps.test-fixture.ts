/**
 * The user flow the flow test dialog's characterization test walks: pull a
 * message, pull Facebook leads, search, select, run, change the date range
 * (custom days too), then run with manual input and close.
 */
import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

export function html() {
  return document.body.innerHTML
    .replace(/radix-:r[0-9a-z]+:/g, "radix-id")
    .replace(/:r[0-9a-z]+:/g, ":rid:");
}

export function settle(ms = 30) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

type User = ReturnType<typeof userEvent.setup>;

async function clickText(user: User, text: string | RegExp) {
  const target = screen.queryAllByText(text)[0];
  if (target) {
    await user.click(target);
    await settle();
  }
  return Boolean(target);
}

async function pickDay(user: User, opener: string, day: string) {
  if (!(await clickText(user, opener))) {
    return;
  }
  const button = Array.from(
    document.querySelectorAll<HTMLButtonElement>('button[name="day"]'),
  ).find((b) => b.textContent === day);
  if (button) {
    await user.click(button);
  }
  await user.keyboard("{Escape}");
  await settle();
}

async function selectAndRun(user: User, steps: Array<string>) {
  const search = screen.queryByPlaceholderText(
    "חיפוש לפי שם, טלפון, אימייל...",
  );
  if (search) {
    for (const value of ["R@X", "05", ""]) {
      fireEvent.change(search, { target: { value } });
      steps.push(html());
    }
  }
  await clickText(user, "בחר הכל");
  steps.push(html());
  await clickText(user, "הרץ טסט");
  await clickText(user, /^הרץ על \d+ לידים$/);
  steps.push(html());
  await clickText(user, "בטל הכל");
  const boxes = screen.queryAllByRole("checkbox");
  for (const box of boxes.slice(0, 3)) {
    await user.click(box);
    steps.push(html());
    await user.click(box);
  }
  if (boxes[0]) {
    await user.click(boxes[0]);
    await clickText(user, "הרץ טסט");
    steps.push(html());
  }
}

export async function walkDialog(steps: Array<string>) {
  const user = userEvent.setup();
  await clickText(user, "משוך הודעה");
  steps.push(html());
  await clickText(user, "משוך לידים מפייסבוק עכשיו");
  steps.push(html());
  await selectAndRun(user, steps);
  for (const range of ["היום", "אתמול", "טווח מותאם"]) {
    await clickText(user, range);
    steps.push(html());
  }
  await pickDay(user, "מתאריך", "3");
  await pickDay(user, "עד תאריך", "9");
  steps.push(html());
  await clickText(user, "משוך לידים מפייסבוק עכשיו");
  await selectAndRun(user, steps);
  await clickText(user, "הזנה ידנית");
  steps.push(html());
  const values = ["רון", "חברה", "0547", "r@z.co", "", "הערה"];
  for (const [i, box] of screen.queryAllByRole("textbox").entries()) {
    fireEvent.change(box, { target: { value: values[i % values.length] } });
  }
  steps.push(html());
  await clickText(user, "הרץ טסט ידני");
  steps.push(html());
  await clickText(user, "סגור");
  steps.push(html());
}
