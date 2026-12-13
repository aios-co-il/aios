/* eslint-disable @typescript-eslint/no-explicit-any -- userEvent instance */
import { act, screen } from "@testing-library/react";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import { im } from "./importDb.test-fixture";

/** The page HTML without Radix's generated ids. */
export function html(): string {
  return document.body.innerHTML.replace(/radix-[^"\s]+/g, "radix-id");
}

/** Lets queued promises, React Query work and renders finish. */
export async function settle() {
  for (let i = 0; i < 4; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });
  }
}

/** The file the case uploads. */
function caseFile(): File {
  const { format, sheet } = im.c;
  if (format === "xlsx") {
    const ws = XLSX.utils.json_to_sheet(sheet.rows, { header: sheet.columns });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "S");
    const buf = XLSX.write(wb, { type: "array", bookType: "xlsx" });
    return new File([buf], "leads.xlsx");
  }
  const rows = format === "empty" ? [] : sheet.rows;
  const text = Papa.unparse({
    fields: sheet.columns,
    data: rows.map((r: any) => sheet.columns.map((c: string) => r[c])),
  });
  return new File([text], format === "txt" ? "leads.txt" : "leads.csv");
}

/** Clicks a button by its text when it is there and enabled. */
async function clickIf(user: any, name: string | RegExp) {
  const b = screen.queryAllByRole("button", { name })[0];
  if (b && !(b as HTMLButtonElement).disabled) {
    await user.click(b);
    await settle();
    return true;
  }
  return false;
}

/** Opens the select at `combo` and picks option `index` when both exist. */
async function choose(user: any, combo: number, index: number | null) {
  const trigger = screen.queryAllByRole("combobox")[combo];
  if (index === null || !trigger || (trigger as HTMLButtonElement).disabled) {
    return;
  }
  await user.click(trigger);
  const options = screen.queryAllByRole("option");
  const target = options[Math.min(index, options.length - 1)];
  if (target) {
    await user.click(target);
  } else {
    await user.keyboard("{Escape}");
  }
  await settle();
}

/** Runs the case's flow through the dialog, taking a shot after each step. */
export async function flow(user: any, shots: Array<string>) {
  const c = im.c;
  await clickIf(user, /ייבוא לידים/);
  shots.push(html());
  const input = document.querySelector<HTMLInputElement>("#leads-upload");
  if (!input) {
    return;
  }
  await user.upload(input, caseFile());
  await settle();
  shots.push(html());
  await choose(user, 0, c.agencyPick);
  await choose(user, 1, c.salesPick);
  for (const m of c.mappingChanges) {
    await choose(user, 2 + m.row, m.option);
  }
  shots.push(html());
  if (c.backFromMapping && (await clickIf(user, /^חזור$/))) {
    shots.push(html());
    return;
  }
  await clickIf(user, /המשך לתצוגה מקדימה/);
  shots.push(html());
  if (c.backFromPreview && (await clickIf(user, /חזור למיפוי/))) {
    await clickIf(user, /המשך לתצוגה מקדימה/);
  }
  if (c.doImport) {
    await clickIf(user, /התחל ייבוא/);
    shots.push(html());
  }
  if (c.closeAtEnd) {
    await clickIf(user, /^סגור$/);
    shots.push(html());
  }
}
