// Photographs a report page the way the client card's send capture does: wait for the
// report's data-snapshot-ready marker, then cut the picture at its data-snapshot-end marker.
import type { Cdp } from "./cdp.ts";

const WIDTH = 1100;
const READY_SCRIPT = `(() => {
  if (document.querySelector('[data-snapshot-error]')) return "error";
  const ready = document.querySelector('[data-snapshot-ready="true"]');
  const end = document.querySelector('[data-snapshot-end="true"]');
  if (!ready || !end) return "";
  return String(Math.ceil(end.getBoundingClientRect().bottom + window.scrollY));
})()`;

/** The JPEG of the page's report summary; throws when it never becomes ready. */
export async function captureReport(
  cdp: Cdp,
  url: string,
  {
    timeoutMs = 60_000,
    settleMs = 1500,
    sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms)),
  } = {},
): Promise<Uint8Array> {
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: WIDTH,
    height: 1400,
    deviceScaleFactor: 2,
    mobile: false,
  });
  await cdp.send("Page.enable");
  await cdp.send("Page.navigate", { url });

  const height = await waitForReport(cdp, timeoutMs, sleep);
  // Charts animate in after the data lands.
  await sleep(settleMs);
  const finalHeight = Number((await evaluate(cdp, READY_SCRIPT)) || height);

  const shot = await cdp.send("Page.captureScreenshot", {
    format: "jpeg",
    quality: 85,
    captureBeyondViewport: true,
    clip: {
      x: 0,
      y: 0,
      width: WIDTH,
      height: Math.min(finalHeight, 8000),
      scale: 1,
    },
  });
  if (typeof shot.data !== "string" || !shot.data) {
    throw new Error("report_shot: chrome returned no picture");
  }
  return new Uint8Array(Buffer.from(shot.data, "base64"));
}

/** The report's height once it is ready. */
async function waitForReport(
  cdp: Cdp,
  timeoutMs: number,
  sleep: (ms: number) => Promise<unknown>,
): Promise<number> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const answer = await evaluate(cdp, READY_SCRIPT);
    if (answer === "error") {
      throw new Error(
        "report_shot: the share link did not load (inactive or broken)",
      );
    }
    if (Number(answer) > 0) {
      return Number(answer);
    }
    await sleep(500);
  }
  throw new Error("report_shot: the report was not ready in time");
}

async function evaluate(cdp: Cdp, expression: string): Promise<string> {
  const reply = await cdp.send("Runtime.evaluate", {
    expression,
    returnByValue: true,
  });
  const result = reply.result as { value?: unknown } | undefined;
  return typeof result?.value === "string" ? result.value : "";
}
