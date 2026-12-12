import { screen, within } from "@testing-library/react";
import {
  DRAFT,
  type Flow,
  LIST,
  PHRASE,
  click,
  draftAndConfirm,
  settle,
} from "./warmingFlows.test-fixture";

/** The warming flows that create, confirm and run a campaign. */
export const LAUNCH_FLOWS: Array<Flow> = [
  {
    name: "launch gated",
    script: { create_campaign: [DRAFT] },
    steps: (user) => draftAndConfirm(user, "לא נכון", "2"),
  },
  {
    name: "launch completes",
    script: {
      create_campaign: [DRAFT],
      confirm_and_launch: [{ data: { pending: 2 } }],
      dispatch_batch: [
        { data: { pending_left: 1 } },
        { data: { completed: true } },
      ],
    },
    steps: async (user) => {
      await draftAndConfirm(user, PHRASE, "2");
      await click(user, "אשר והתחל שליחה מדורגת");
    },
  },
  {
    name: "launch daily cap",
    script: {
      create_campaign: [DRAFT],
      confirm_and_launch: [{ data: { pending: 2 } }],
      dispatch_batch: [{ data: { paused_daily_cap: true } }],
    },
    steps: async (user) => {
      await draftAndConfirm(user, PHRASE, "2");
      await click(user, "אשר והתחל שליחה מדורגת");
    },
  },
  {
    name: "launch error",
    script: {
      create_campaign: [DRAFT],
      confirm_and_launch: [{ data: { error: "no" } }],
    },
    steps: async (user) => {
      await draftAndConfirm(user, PHRASE, "2");
      await click(user, "אשר והתחל שליחה מדורגת");
    },
  },
  {
    name: "zero recipients",
    script: {
      create_campaign: [
        { data: { campaign: { id: "draft-0" }, recipient_count: 0 } },
      ],
    },
    steps: (user) => draftAndConfirm(user, PHRASE, "0"),
  },
  {
    name: "second draft resets",
    script: { create_campaign: [DRAFT] },
    steps: async (user) => {
      await draftAndConfirm(user, PHRASE, "2");
      await click(user, "צור טיוטה (בלי לשלוח)");
    },
  },
  {
    name: "running row",
    script: {
      ...LIST,
      dispatch_batch: [{ throws: "send" }],
      pause_campaign: [{ data: {} }],
    },
    steps: async (user) => {
      const row = within(screen.getByText("רץ").closest("li") as HTMLElement);
      const [play, pause] = row.getAllByRole("button");
      await user.click(play);
      await settle();
      await user.click(pause);
      await settle();
      await click(user, "רענן קמפיינים");
    },
  },
];
