import type userEvent from "@testing-library/user-event";
import { act, fireEvent, screen } from "@testing-library/react";
import { fb, rec } from "./facebookTableDialog.test-fixture";

/** The page HTML without Radix's generated ids. */
export function html(): string {
  return document.body.innerHTML.replace(/radix-[^"\s]+/g, "radix-id");
}

/** Opens a Radix select by its index and picks the option at `index`. */
export async function choose(
  user: ReturnType<typeof userEvent.setup>,
  combo: number,
  index: number,
) {
  const boxes = screen.queryAllByRole("combobox");
  if (!boxes[combo]) {
    return rec("no-combobox", combo);
  }
  await user.click(boxes[combo]);
  const options = screen.queryAllByRole("option");
  const target = options[Math.min(index, options.length - 1)];
  if (target) {
    await user.click(target);
  }
}

/** Lets queued promises, React Query notifications and renders finish. */
export async function settle() {
  for (let i = 0; i < 4; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });
  }
}

/** Fills, validates and submits the open dialog's form as the case says. */
export async function runFormSteps(
  user: ReturnType<typeof userEvent.setup>,
  shots: Array<string>,
) {
  const form = document.querySelector("form");
  if (form) {
    const c = fb.c;
    if (c.integrations.length > 1 && c.pickSecondIntegration) {
      await choose(user, 0, 1);
    }
    const name = document.querySelector<HTMLInputElement>(
      "input[id$='table-name']",
    );
    if (c.tableName && name) {
      await user.type(name, c.tableName);
    }
    const ad = document.querySelector<HTMLInputElement>(
      "input[id$='ad-account-id']",
    );
    if (c.adInput && ad) {
      await user.type(ad, c.adInput);
    }
    await user.click(screen.getByRole("button", { name: "בדוק חשבון" }));
    await settle();
    shots.push(html());
    const base = screen.queryAllByRole("combobox").length - 2;
    if (c.pickDateRange) {
      await choose(user, base, 2);
    }
    if (c.category) {
      await user.type(
        screen.getByPlaceholderText(/^(Facebook Insights|איקומרס)$/),
        c.category,
      );
    }
    if (c.pickAgency && c.agencies.length > 0) {
      await choose(user, base + 1, 1);
      if (c.clientSearch) {
        await user.type(
          screen.getByPlaceholderText("חפש לקוח..."),
          c.clientSearch,
        );
      }
      if (c.pickClient) {
        await choose(user, base + 2, 1);
      }
    }
    shots.push(html());
    if (c.forceSubmit) {
      fireEvent.submit(form);
    } else {
      await user.click(screen.getByRole("button", { name: "צור טבלה" }));
    }
    await settle();
    shots.push(html());
    if (c.cancelAtEnd) {
      await user.click(screen.getByRole("button", { name: "ביטול" }));
    }
  }
}
