import { screen, within } from "@testing-library/react";
import {
  type Flow,
  byId,
  type User,
  WITH_LINES,
  click,
  settle,
} from "./settingsFlows.test-fixture";

/** Clicks the delete button on the card of line `name`. */
async function remove(user: User, name: string) {
  const card = screen.getByText(name).closest(".border-emerald-500\\/20");
  const button = within(card as HTMLElement)
    .getAllByRole("button")
    .find((b) => !b.textContent);
  await user.click(button as HTMLElement);
  await settle();
}

/** Flows over the connected-line cards. */
export const LINE_FLOWS: Array<Flow> = [
  {
    name: "disconnect",
    script: {
      ...WITH_LINES,
      auth: {
        disconnect: [
          { data: { success: true } },
          { data: { success: false } },
          { httpError: { error: "gone" } },
        ],
      },
    },
    confirms: [false, true, true, true],
    steps: async (user) => {
      await remove(user, "Kapso line");
      await remove(user, "Kapso line");
      await remove(user, "line l-2");
      await remove(user, "line l-3");
    },
  },
  {
    name: "register cloud api",
    script: {
      ...WITH_LINES,
      auth: {
        register_cloud_api: [
          { data: { success: true, message: "registered" } },
          { data: { success: true } },
          { data: { success: false, guidance: "try again" } },
          { httpError: { error: "pin wrong", guidance: "reset pin" } },
          { data: { success: false, error: "plain" } },
        ],
      },
    },
    steps: async (user) => {
      const field = byId("cloud-pin-l-2");
      for (const pin of ["12x3456", "111111", "222222", "333333", "444444"]) {
        await user.clear(field);
        await user.type(field, pin);
        await settle();
        await click(user, "השלם רישום Cloud API");
      }
    },
  },
  {
    name: "share dialog",
    script: WITH_LINES,
    steps: async (user) => {
      const buttons = screen.getAllByRole("button", {
        name: /שתף חיבור עם ארגון/,
      });
      for (const button of buttons) {
        await user.click(button);
        await settle();
        await click(user, "stub keep");
        await click(user, "stub close");
      }
    },
  },
];
