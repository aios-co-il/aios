import { act, fireEvent } from "@testing-library/react";

const TYPES = [
  "phone_field",
  "phone_manual",
  "group_field",
  "group_manual",
  "contact_lookup",
  "group_lookup",
];

export async function settle() {
  for (let i = 0; i < 6; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

function rows() {
  return Array.from(
    document.body.querySelectorAll<HTMLElement>(".rounded-lg.border"),
  );
}

function selects(row: HTMLElement) {
  return Array.from(row.querySelectorAll<HTMLElement>("[data-select]"));
}

function items(select: HTMLElement) {
  return Array.from(select.querySelectorAll<HTMLElement>("[data-item]"));
}

async function step(steps: Array<string>, action: () => void) {
  action();
  await settle();
  steps.push(document.body.innerHTML);
}

function type(row: HTMLElement, value: string) {
  const input = row.querySelector("input");
  if (input) {
    fireEvent.change(input, { target: { value } });
  }
}

async function pickAll(steps: Array<string>, index: number) {
  const count = items(selects(rows()[0])[index]).length;
  for (let i = 0; i < count; i += 1) {
    await step(steps, () =>
      fireEvent.click(items(selects(rows()[0])[index])[i]),
    );
  }
}

async function searchAndPick(
  steps: Array<string>,
  list: number,
  queries: Array<string>,
) {
  for (const q of queries) {
    await step(steps, () => type(rows()[0], q));
    const options = items(selects(rows()[0])[list]);
    if (options.length) {
      await step(steps, () => fireEvent.click(options[options.length - 1]));
    }
  }
}

async function editValue(steps: Array<string>, kind: string) {
  if (kind === "phone_field" || kind === "group_field") {
    await pickAll(steps, 1);
  } else if (kind === "phone_manual" || kind === "group_manual") {
    await step(steps, () => type(rows()[0], "050-7777777"));
  } else if (kind === "contact_lookup") {
    await searchAndPick(steps, 2, ["", "דנה", "  DAN ", "zz"]);
    await step(steps, () => fireEvent.click(items(selects(rows()[0])[1])[1]));
    await searchAndPick(steps, 2, ["", "beta", "052"]);
  } else {
    await searchAndPick(steps, 1, ["", "sup", "צוות", "xx"]);
  }
}

/** Walks the first row through every type and its editor, then adds and removes rows. */
export async function walkEditor(steps: Array<string>) {
  for (const kind of TYPES) {
    await step(steps, () => {
      const option = items(selects(rows()[0])[0]).find(
        (b) => b.dataset.item === kind,
      );
      if (option) {
        fireEvent.click(option);
      }
    });
    await editValue(steps, kind);
  }
  function add() {
    return Array.from(document.body.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("הוסף יעד"),
    );
  }
  await step(steps, () => add()?.click());
  await step(steps, () => add()?.click());
  for (let i = 0; i < 3; i += 1) {
    await step(steps, () => {
      const trash = document.body.querySelector<HTMLElement>(
        "button.text-destructive",
      );
      trash?.click();
    });
  }
}
