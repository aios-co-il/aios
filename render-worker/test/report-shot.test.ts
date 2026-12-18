import { describe, expect, test, vi } from "vitest";
import { captureReport } from "../src/report-shot/capture.ts";
import type { Cdp } from "../src/report-shot/cdp.ts";
import { runReportShot } from "../src/report-shot/handler.ts";
import { shotOrigins, snapshotUrl } from "../src/report-shot/url.ts";
import type { SupabaseRest } from "../src/supabaseRest.ts";
import { runOf } from "./fakes.ts";

const PROD = ["https://aios.co.il"];

describe("snapshotUrl", () => {
  test("opens a table or dashboard share link of this app in snapshot view", () => {
    expect(
      snapshotUrl("https://aios.co.il/shared/table/abcDEF123_-x?x=1", PROD),
    ).toBe("https://aios.co.il/shared/table/abcDEF123_-x?snapshot=1");
    expect(
      snapshotUrl("https://aios.co.il/shared/dashboard/abcdefgh12", PROD),
    ).toBe("https://aios.co.il/shared/dashboard/abcdefgh12?snapshot=1");
  });

  test("opens short custom share slugs", () => {
    expect(snapshotUrl("https://aios.co.il/shared/table/br-y51z", PROD)).toBe(
      "https://aios.co.il/shared/table/br-y51z?snapshot=1",
    );
    expect(snapshotUrl("https://aios.co.il/shared/dashboard/abc", PROD)).toBe(
      "https://aios.co.il/shared/dashboard/abc?snapshot=1",
    );
  });

  test.each([
    "http://aios.co.il/shared/table/abcdefgh12",
    "https://evil.example/shared/table/abcdefgh12",
    "https://aios.co.il/t/x/settings",
    "https://aios.co.il/shared/table/../../admin",
    "https://aios.co.il/shared/table/ab",
    "not a url",
    null,
  ])("refuses %s", (raw) => {
    expect(() => snapshotUrl(raw, PROD)).toThrow(/report_shot/);
  });
});

describe("shotOrigins", () => {
  test("uses REPORT_SHOT_ORIGINS, else the environment's app", () => {
    expect(
      shotOrigins({ REPORT_SHOT_ORIGINS: "https://a.test, https://b.test" }),
    ).toEqual(["https://a.test", "https://b.test"]);
    expect(shotOrigins({ WORKER_ENV: "production" })).toEqual(PROD);
    expect(shotOrigins({ WORKER_ENV: "staging" })).toEqual([
      "https://staging.aios.co.il",
    ]);
  });
});

/** A page whose ready check answers `answers` in turn, then the last one. */
function fakeCdp(answers: Array<string>) {
  const sent: Array<{ method: string; params?: object }> = [];
  const cdp: Cdp = {
    send: async (method, params) => {
      sent.push({ method, params });
      if (method === "Runtime.evaluate") {
        return {
          result: { value: answers.length > 1 ? answers.shift() : answers[0] },
        };
      }
      if (method === "Page.captureScreenshot") {
        return { data: Buffer.from("jpeg").toString("base64") };
      }
      return {};
    },
    close: () => {},
  };
  return { cdp, sent };
}

async function noSleep() {}

describe("captureReport", () => {
  test("waits for the ready marker and cuts the picture at the end marker", async () => {
    const { cdp, sent } = fakeCdp(["", "", "900", "1200"]);

    const bytes = await captureReport(
      cdp,
      "https://aios.co.il/shared/table/x?snapshot=1",
      {
        sleep: noSleep,
      },
    );

    expect(Buffer.from(bytes).toString()).toBe("jpeg");
    const shot = sent.find((call) => call.method === "Page.captureScreenshot");
    expect(shot?.params).toMatchObject({ clip: { height: 1200, width: 1100 } });
  });

  test("fails on a share link that did not load", async () => {
    const { cdp } = fakeCdp(["error"]);

    await expect(captureReport(cdp, "u", { sleep: noSleep })).rejects.toThrow(
      /did not load/,
    );
  });

  test("fails when the report is never ready", async () => {
    const { cdp } = fakeCdp([""]);

    await expect(
      captureReport(cdp, "u", { sleep: noSleep, timeoutMs: 5 }),
    ).rejects.toThrow(/not ready/);
  });
});

describe("runReportShot", () => {
  test("stores the picture in the run's tenant folder and closes the browser", async () => {
    const upload = vi.fn(async () => new Response());
    const close = vi.fn(async () => {});
    const capture = vi.fn(async () => new Uint8Array([1]));
    const run = runOf({
      id: "run-9",
      kind: "report_shot",
      input: { share_url: "https://aios.co.il/shared/table/abcdefgh12" },
    });

    const result = await runReportShot(
      {
        db: { upload } as unknown as SupabaseRest,
        run,
        submitting: (submit) => submit(),
      },
      {
        chromePath: async () => "/chrome",
        launchPage: async () => ({ cdp: fakeCdp([""]).cdp, close }),
        captureReport: capture,
        origins: PROD,
      },
    );

    expect(capture).toHaveBeenCalledWith(
      expect.anything(),
      "https://aios.co.il/shared/table/abcdefgh12?snapshot=1",
    );
    expect(upload).toHaveBeenCalledWith(
      "report-shots",
      "t1/run-9.jpg",
      new Uint8Array([1]),
      "image/jpeg",
    );
    expect(result.output).toEqual({
      image_bucket: "report-shots",
      image_path: "t1/run-9.jpg",
    });
    expect(close).toHaveBeenCalled();
  });

  test("never opens a browser for a URL outside this app", async () => {
    const launch = vi.fn();
    const run = runOf({
      kind: "report_shot",
      input: { share_url: "https://evil.example/x" },
    });

    await expect(
      runReportShot(
        { db: {} as SupabaseRest, run, submitting: (submit) => submit() },
        {
          chromePath: async () => "/c",
          launchPage: launch,
          captureReport: vi.fn(),
          origins: PROD,
        },
      ),
    ).rejects.toThrow(/report_shot/);
    expect(launch).not.toHaveBeenCalled();
  });
});
