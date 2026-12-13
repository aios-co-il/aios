// The page a report picture is taken of. Run input is written by tenant members, so only a
// share link of this environment's app (a table or dashboard report) is ever opened.
// Share slugs may be short custom ones (Production has 3-7 characters), so any length from 3 is allowed.

const SHARE_PATH = /^\/shared\/(table|dashboard)\/[A-Za-z0-9_-]{3,128}$/;

/** The app origins whose share links may be photographed: REPORT_SHOT_ORIGINS, else the environment's app. */
export function shotOrigins(
  env: NodeJS.ProcessEnv = process.env,
): Array<string> {
  const listed = (env.REPORT_SHOT_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (listed.length) {
    return listed;
  }
  return env.WORKER_ENV === "production"
    ? ["https://aios.co.il"]
    : ["https://staging.aios.co.il"];
}

/** The share link opened in its summary-only snapshot view, or an error for any other URL. */
export function snapshotUrl(raw: unknown, origins: Array<string>): string {
  let url: URL;
  try {
    url = new URL(String(raw ?? ""));
  } catch {
    throw new Error("report_shot: share_url is not a URL");
  }
  if (url.protocol !== "https:" || !origins.includes(url.origin)) {
    throw new Error(`report_shot: ${url.origin} is not this environment's app`);
  }
  if (!SHARE_PATH.test(url.pathname)) {
    throw new Error(
      "report_shot: share_url is not a table or dashboard share link",
    );
  }
  return `${url.origin}${url.pathname}?snapshot=1`;
}
