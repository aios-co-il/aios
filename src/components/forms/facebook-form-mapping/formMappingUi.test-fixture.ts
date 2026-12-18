/* eslint-disable @typescript-eslint/no-explicit-any -- userEvent instance */
import { act, screen } from "@testing-library/react";
import { fm, rec } from "./formMappingDb.test-fixture";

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

/** The select trigger in the block whose label reads `label`. */
function comboByLabel(label: string): HTMLElement | null {
  const el = screen.queryAllByText(label, { selector: "label" })[0];
  const box = el?.closest("div.space-y-2, div.space-y-4");
  return box?.querySelector<HTMLElement>("[role=combobox]") ?? null;
}

/** Opens a select and picks the option at `index`; optionally types a search first. */
export async function chooseIn(
  user: any,
  trigger: HTMLElement | null,
  index: number | null,
  search = "",
) {
  if (index === null || !trigger) {
    return;
  }
  await user.click(trigger);
  if (search) {
    const box = screen.queryByPlaceholderText("חפש עמוד לפי שם...");
    if (box) {
      await user.type(box, search);
    }
  }
  const options = screen.queryAllByRole("option");
  const target = options[Math.min(index, options.length - 1)];
  if (target) {
    await user.click(target);
  } else {
    await user.keyboard("{Escape}");
  }
  await settle();
}

/** Clicks a button by its exact text or title when it is there. */
async function clickIf(user: any, name: string) {
  const b =
    screen.queryAllByRole("button", { name })[0] ??
    screen.queryAllByTitle(name)[0];
  if (b && !(b as HTMLButtonElement).disabled) {
    await user.click(b);
    await settle();
  }
}

/** Runs the case's steps in the mapped-forms list. */
export async function listSteps(user: any) {
  const c = fm.c;
  if (c.listAction === "edit") {
    await clickIf(user, "ערוך מיפוי");
  } else if (c.listAction === "delete") {
    await clickIf(user, "הסר טופס");
  } else if (c.listAction === "add") {
    await clickIf(user, "הוסף טופס");
  }
}

/** Runs the case's steps in the form editor. */
export async function editorSteps(user: any, shots: Array<string>) {
  const c = fm.c;
  if (c.manualPage) {
    await clickIf(user, "הזן Page ID ידנית");
    const id = screen.queryByPlaceholderText("הזן Page ID (למשל: 123456789)");
    if (id) {
      await user.type(id, c.manualPage.id);
      await user.type(
        screen.getByPlaceholderText("הזן Page Access Token (חובה להזנה ידנית)"),
        c.manualPage.token,
      );
      await clickIf(user, "אשר");
      await clickIf(user, "ביטול");
    }
  }
  await chooseIn(
    user,
    comboByLabel("בחר עמוד פייסבוק"),
    c.pagePick,
    c.pageSearch,
  );
  await chooseIn(user, comboByLabel("בחר טופס"), c.formPick);
  shots.push(html());
  const fieldBoxes = document.querySelectorAll<HTMLElement>(
    "div.grid.grid-cols-2 [role=combobox]",
  );
  await chooseIn(user, fieldBoxes[fieldBoxes.length - 1] ?? null, c.fieldPick);
  await chooseIn(
    user,
    comboByLabel("סוכנות ברירת מחדל ללידים מטופס זה"),
    c.agencyPick,
  );
  await chooseIn(
    user,
    comboByLabel("הלקוח שיקבל את הלידים מטופס זה"),
    c.clientPick,
  );
  const crm = document.getElementById("create-crm-lead");
  if (c.toggleCrm && crm) {
    await user.click(crm);
  }
  for (const i of c.salesToggles) {
    const box = document.querySelectorAll<HTMLElement>("[id^='sp-']")[i];
    if (box) {
      await user.click(box);
    }
  }
  if (c.clearSales) {
    await clickIf(user, "נקה בחירה");
  }
  await chooseIn(
    user,
    comboByLabel("תווית ברירת מחדל ללידים מטופס זה"),
    c.tagPick,
  );
  shots.push(html());
  if (c.finish === "save") {
    await clickIf(user, "שמור מיפוי");
  } else if (c.finish === "cancel") {
    await clickIf(user, "ביטול");
  }
  rec("done");
}
