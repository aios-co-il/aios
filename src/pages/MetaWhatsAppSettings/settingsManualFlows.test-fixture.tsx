import { expect } from "vitest";
import { screen } from "@testing-library/react";
import { ACCOUNTS, SAVED, assets } from "./settingsData.test-fixture";
import {
  type Flow,
  byId,
  type User,
  WITH_LINES,
  click,
  fill,
  meta,
  settle,
} from "./settingsFlows.test-fixture";

const SYNC = /סנכרון חשבונות ומספרים/;

/** Ticks the phone option `id`. */
async function tick(user: User, id: string) {
  await user.click(byId(`phone-${id}`));
  await settle();
}

/** Flows through the manual Access Token + PIN card. */
export const MANUAL_FLOWS: Array<Flow> = [
  {
    name: "load, select all, connect",
    script: {
      ...WITH_LINES,
      auth: {
        list_assets: [assets(ACCOUNTS)],
        connect_manual: [
          { data: { success: true, connections: [{}], warnings: ["w"] } },
        ],
      },
    },
    steps: async (user) => {
      await meta(user);
      await fill(user, /PIN בן 6 ספרות לרישום/, "4821931");
      await fill(user, "2. Access Token", " EAAG1 ");
      await fill(user, /WhatsApp Business Account ID/, "12a3");
      await fill(user, /Business Portfolio ID/, "9b8");
      await click(user, SYNC);
      await click(user, "בחר הכול");
      await click(user, "נקה בחירה");
      await click(user, "בחר הכול");
      await tick(user, "ph-2");
      await click(user, /4\. חיבור/);
    },
  },
  {
    name: "saved token, pending phone needs pin",
    script: {
      auth: {
        config: [SAVED],
        list_assets: [assets(ACCOUNTS.slice(0, 1))],
        connect_manual: [
          {
            httpError: { error: "pin", code: "pin_required_for_registration" },
          },
          { data: { success: false } },
          { data: { success: true } },
        ],
      },
    },
    steps: async (user) => {
      await meta(user);
      await click(user, SYNC);
      await tick(user, "ph-2");
      await click(user, /חיבור המספר הנבחר/);
      await tick(user, "ph-1");
      await fill(user, /PIN בן 6 ספרות לרישום/, "123456");
      await click(user, /4\. חיבור/);
      await click(user, /4\. חיבור/);
      await tick(user, "ph-2");
      await tick(user, "ph-5");
      await fill(user, /PIN בן 6 ספרות לרישום/, "12");
      await fill(user, /PIN בן 6 ספרות לרישום/, "654321");
      await click(user, /4\. חיבור/);
    },
  },
  {
    name: "load errors, limited discovery, nothing found",
    script: {
      auth: {
        config: [SAVED],
        list_assets: [
          { httpError: { error: "denied", discovery: { tried: ["a"] } } },
          { data: { error: "in body" } },
          assets([], true),
          assets(ACCOUNTS.slice(1, 3), true),
          { data: { success: false, code: "c" } },
          { data: { success: true } },
        ],
      },
    },
    steps: async (user) => {
      await meta(user);
      for (let i = 0; i < 6; i++) {
        await click(user, SYNC);
      }
    },
  },
  {
    name: "two wabas without token, token edit clears",
    script: {
      ...WITH_LINES,
      auth: {
        config: [SAVED],
        list_assets: [assets(ACCOUNTS)],
        connect_manual: [{ data: { success: true } }],
      },
    },
    steps: async (user) => {
      await meta(user);
      await click(user, SYNC);
      await tick(user, "ph-2");
      await tick(user, "ph-6");
      await tick(user, "ph-3");
      await click(user, /4\. חיבור/);
      await click(user, SYNC);
      await tick(user, "ph-3");
      await fill(user, "2. Access Token", "x");
      expect(screen.queryByText("First WABA")).toBeNull();
    },
  },
  {
    name: "diagnose",
    script: {
      auth: {
        diagnose: [
          { data: { ok: true, waba: "w" } },
          { data: { error: "diag", code: "d" } },
        ],
      },
    },
    steps: async (user) => {
      await meta(user);
      await click(user, /בדיקת תצורת Meta/);
      await click(user, /בדיקת תצורת Meta/);
    },
  },
];
