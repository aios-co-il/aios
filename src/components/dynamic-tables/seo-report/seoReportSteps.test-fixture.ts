import { fireEvent, screen, within } from "@testing-library/react";
import type userEvent from "@testing-library/user-event";
import { act } from "@testing-library/react";

type User = ReturnType<typeof userEvent.setup>;
type Rand = () => number;
const CREATE = /^(צור דוח SEO|יוצר דוח\.\.\.)$/;

/** Lets pending queries and effects settle. */
export async function flush() {
  await act(async () => {
    for (let i = 0; i < 8; i++) {
      await new Promise((res) => setTimeout(res, 0));
    }
  });
}

/** One random index into a list of the given length. */
function at(r: Rand, length: number) {
  return Math.floor(r() * length);
}

/** Opens the client picker, maybe types a letter, and picks a client. */
async function pickClient(user: User, dialog: HTMLElement, r: Rand) {
  await user.click(within(dialog).getAllByRole("combobox")[0]);
  await flush();
  if (r() < 0.3) {
    await user.type(
      screen.getByPlaceholderText("חפש לקוח..."),
      String.fromCharCode(97 + at(r, 26)),
    );
  }
  const opts = Array.from(
    document.querySelectorAll("[data-radix-popper-content-wrapper] button"),
  ) as Array<HTMLElement>;
  if (opts.length) {
    await user.click(opts[at(r, opts.length)]);
  } else {
    await user.keyboard("{Escape}");
  }
}

/** Opens a Radix select and picks an enabled option, or closes it. */
async function pickOption(user: User, box: HTMLElement, r: Rand) {
  await user.click(box);
  await flush();
  const opts = screen
    .queryAllByRole("option")
    .filter((o) => o.getAttribute("aria-disabled") !== "true");
  if (opts.length) {
    await user.click(opts[at(r, opts.length)]);
  } else {
    await user.keyboard("{Escape}");
  }
}

/** Clicks the create-report button when it is there. */
async function clickCreate(user: User, dialog: HTMLElement) {
  const btn = within(dialog).queryByText(CREATE)?.closest("button");
  if (btn) {
    await user.click(btn);
  }
}

/** Fills every source picker of the new-report form, then creates. */
async function fillForm(user: User, dialog: HTMLElement, r: Rand) {
  for (let i = 1; i < 6; i++) {
    const boxes = within(dialog).getAllByRole("combobox");
    if (i >= boxes.length) {
      break;
    }
    await pickOption(user, boxes[i], r);
    await flush();
  }
  await clickCreate(user, dialog);
}

/** Retypes the new-report domain. */
async function typeDomain(user: User, input: HTMLElement, r: Rand) {
  await user.clear(input);
  const v = ["acme.co.il", "https://www.Beta.com/x", "", "gamma"][at(r, 4)];
  if (v) {
    await user.type(input, v);
  }
}

/** Takes one random step the current screen allows. */
export async function randomStep(user: User, dialog: HTMLElement, r: Rand) {
  const kinds = ["client", "client"];
  const nativeSel = dialog.querySelector(
    "select:not([aria-hidden])",
  ) as HTMLSelectElement | null;
  if (nativeSel) {
    kinds.push("domain");
  }
  if (within(dialog).queryByText("צור כטבלה")) {
    kinds.push("table");
  }
  const domInput = within(dialog).queryByPlaceholderText("example.co.il");
  if (domInput) {
    kinds.push("type", "radix", "radix", "create", "full", "full", "full");
  }
  const kind = kinds[at(r, kinds.length)];
  if (kind === "client") {
    await pickClient(user, dialog, r);
  } else if (kind === "domain" && nativeSel) {
    const value = nativeSel.options[at(r, nativeSel.options.length)].value;
    fireEvent.change(nativeSel, { target: { value } });
  } else if (kind === "table") {
    await user.click(within(dialog).getByText("צור כטבלה"));
  } else if (kind === "type" && domInput) {
    await typeDomain(user, domInput, r);
  } else if (kind === "radix") {
    const boxes = within(dialog).getAllByRole("combobox").slice(1);
    if (boxes.length) {
      await pickOption(user, boxes[at(r, boxes.length)], r);
    }
  } else if (kind === "full") {
    await fillForm(user, dialog, r);
  } else if (kind === "create") {
    await clickCreate(user, dialog);
  }
}
