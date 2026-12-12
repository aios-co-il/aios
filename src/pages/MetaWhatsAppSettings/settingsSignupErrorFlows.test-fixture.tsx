import { fb } from "./settings.test-fixture";
import {
  FINISH,
  LAUNCH,
  answerLogin,
} from "./settingsSignupFlows.test-fixture";
import {
  type Flow,
  WITH_LINES,
  click,
  meta,
  post,
  wait,
} from "./settingsFlows.test-fixture";

/** Flows where Embedded Signup fails, and the jump to the manual card. */
export const SIGNUP_ERROR_FLOWS: Array<Flow> = [
  {
    name: "sdk load error and missing sdk",
    script: {},
    steps: async (user) => {
      await meta(user);
      fb.loadError = "blocked";
      await click(user, LAUNCH);
      fb.loadError = null;
      fb.missing = true;
      await click(user, LAUNCH);
    },
  },
  {
    name: "complete 401, waba not granted, thrown, no data",
    script: {
      ...WITH_LINES,
      auth: {
        complete: [
          { httpError: { error: "x" }, status: 401 },
          { httpError: { error: "no waba", code: "waba_not_granted" } },
          { httpError: null },
          { throws: "network" },
          { data: null },
        ],
      },
    },
    steps: async (user) => {
      await meta(user);
      await click(user, "הסתרה");
      for (let i = 0; i < 5; i++) {
        await click(user, LAUNCH);
        await post(FINISH);
        await answerLogin({ authResponse: { code: `code-${i}` } });
        if (i === 1) {
          await click(user, "הסתרה");
        }
      }
    },
  },
  {
    name: "jump to manual",
    script: {},
    steps: async (user) => {
      await meta(user);
      await click(user, "הסתרה");
      await click(user, /עברו לחיבור הידני/);
      await wait(350);
      await click(user, "הסתרה");
      await click(user, "פתיחה");
    },
  },
];
