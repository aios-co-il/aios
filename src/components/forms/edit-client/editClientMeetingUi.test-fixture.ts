/* eslint-disable @typescript-eslint/no-explicit-any -- userEvent instance */
import { screen } from "@testing-library/react";
import { ec } from "./editClientDb.test-fixture";
import {
  button,
  choose,
  clickEl,
  html,
  retype,
} from "./editClientUi.test-fixture";

/** Clicks the tab with this name. */
async function openTab(user: any, name: RegExp) {
  return clickEl(user, screen.queryAllByRole("tab", { name })[0]);
}

/** Runs the meeting-tab steps of the case. */
async function meetingFlow(user: any, shots: Array<string>) {
  const a = ec.c.act;
  if (!(await openTab(user, /פגישה/))) {
    return;
  }
  shots.push(html());
  const days = document.querySelectorAll(
    '[role="grid"] button:not([disabled])',
  );
  await clickEl(user, days[a.meetingDay]);
  await choose(user, 0, a.startPick);
  if (a.endPick !== null) {
    await choose(user, 1, a.endPick);
  }
  await retype(
    user,
    screen.queryAllByPlaceholderText(/^פגישה עם/)[0],
    "קיק-אוף",
  );
  await retype(
    user,
    screen.queryAllByPlaceholderText(/Google Meet/)[0],
    "משרד",
  );
  const boxes = screen.queryAllByRole("checkbox");
  for (const i of a.invite) {
    await clickEl(user, boxes[i]);
  }
  shots.push(html());
  await clickEl(user, button(/קבע פגישה/));
  shots.push(html());
}

/** Runs the duplicate, meeting and other-tab steps of the case. */
export async function otherFlow(user: any, shots: Array<string>) {
  const a = ec.c.act;
  if (ec.c.duplicate) {
    await clickEl(user, button(/שכפל לקוח/));
  }
  if (a.meeting) {
    await meetingFlow(user, shots);
  }
  const names: Record<string, RegExp> = {
    files: /קבצים/,
    updates: /עדכונים/,
    connections: /חיבורים/,
    "auto-send": /שליחה אוטומטית/,
  };
  for (const tab of a.tabs) {
    if (await openTab(user, names[tab])) {
      shots.push(html());
    }
  }
}
