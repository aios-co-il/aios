import { act } from "@testing-library/react";
import { fb } from "./settings.test-fixture";
import {
  type Flow,
  byId,
  click,
  fill,
  meta,
  post,
  settle,
  wait,
} from "./settingsFlows.test-fixture";

/** Answers the pending Meta login with `response`. */
export async function answerLogin(response: Record<string, unknown>) {
  await act(async () => {
    fb.callback?.(response);
  });
  await settle();
}

export const LAUNCH = /המשך לחיבור מאובטח/;
export const FINISH = {
  type: "WA_EMBEDDED_SIGNUP",
  event: "FINISH",
  data: { a: 1 },
};

/** Flows through Meta Embedded Signup. */
export const SIGNUP_FLOWS: Array<Flow> = [
  {
    name: "new number, session first, two lines",
    script: {
      auth: {
        complete: [
          {
            data: {
              success: true,
              connections: [{}, {}],
              warnings: ["partial"],
            },
          },
        ],
      },
    },
    steps: async (user) => {
      await meta(user);
      await user.click(byId("new_number"));
      await click(user, LAUNCH);
      await fill(user, /PIN לאימות דו/, "12ab3456789");
      await click(user, LAUNCH);
      await post(FINISH);
      await answerLogin({ authResponse: { code: "code-1" } });
    },
  },
  {
    name: "coexistence token, timer, exchange failure",
    script: {
      auth: {
        complete: [
          {
            data: {
              success: false,
              error: "bad",
              code: "code_exchange_failed",
            },
          },
        ],
      },
    },
    steps: async (user) => {
      await meta(user);
      await click(user, "הסתרה");
      await click(user, LAUNCH);
      await answerLogin({ authResponse: { accessToken: "tok-1" } });
      await wait(2100);
      await post({ ...FINISH, event: "FINISH_ONLY_WABA" });
    },
  },
  {
    name: "ignored messages, cancel, error, bad code",
    script: {},
    steps: async (user) => {
      await meta(user);
      await click(user, LAUNCH);
      await post(FINISH, "https://evil.example");
      await post("not json");
      await post("42");
      await post({ type: "OTHER", event: "FINISH" });
      await post(JSON.stringify({ ...FINISH, event: "CANCEL" }));
      await click(user, LAUNCH);
      await answerLogin({ authResponse: { code: "code-2" } });
      await post(FINISH, "https://evil.example");
      await post({ type: "WA_EMBEDDED_SIGNUP", event: "ERROR", data: {} });
      await click(user, LAUNCH);
      await post({
        type: "WA_EMBEDDED_SIGNUP",
        event: "ERROR",
        data: { error_message: "meta says no" },
      });
      await click(user, LAUNCH);
      await answerLogin({ authResponse: { code: "cb=xyz" } });
      await answerLogin({});
    },
  },
  {
    name: "cancel while completing is ignored",
    script: {
      auth: { complete: [{ data: { success: true } }] },
    },
    steps: async (user) => {
      await meta(user);
      await click(user, LAUNCH);
      await answerLogin({ authResponse: { code: "c", accessToken: "t" } });
      await post({ type: "WA_EMBEDDED_SIGNUP", event: "CANCEL" });
      await click(user, LAUNCH);
      await post(FINISH);
      await act(async () => {
        fb.callback?.({ authResponse: { code: "c2" } });
        window.dispatchEvent(
          new MessageEvent("message", {
            data: { type: "WA_EMBEDDED_SIGNUP", event: "CANCEL" },
            origin: "https://business.facebook.com",
          }),
        );
      });
      await wait(2100);
    },
  },
];
