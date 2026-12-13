// A headless page over the Chrome DevTools Protocol, with the chrome-headless-shell Remotion
// already installs in the worker image (`npx remotion browser ensure`), and Node's own
// WebSocket, so the report picture needs no new dependency.
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { connect } from "./cdp.ts";

const REMOTION_DIR =
  "/opt/aios/workers/creative-video/remotion/node_modules/.remotion";

/** CHROME_PATH, else the chrome-headless-shell binary under Remotion's browser folder. */
export async function chromePath(
  env: NodeJS.ProcessEnv = process.env,
  root = REMOTION_DIR,
): Promise<string> {
  if (env.CHROME_PATH?.trim()) {
    return env.CHROME_PATH.trim();
  }
  const found = await findFile(root, "chrome-headless-shell", 5);
  if (!found) {
    throw new Error(
      `report_shot: no chrome-headless-shell under ${root} (set CHROME_PATH)`,
    );
  }
  return found;
}

async function findFile(
  dir: string,
  name: string,
  depth: number,
): Promise<string | null> {
  if (depth < 0) {
    return null;
  }
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    if (entry.isFile() && entry.name === name) {
      return join(dir, entry.name);
    }
  }
  for (const entry of entries) {
    if (entry.isDirectory()) {
      const found = await findFile(join(dir, entry.name), name, depth - 1);
      if (found) {
        return found;
      }
    }
  }
  return null;
}

/** Starts a headless browser on a blank page; close() ends it and removes its profile. */
export async function launchPage(binary: string, timeoutMs = 30_000) {
  const profile = await mkdtemp(join(tmpdir(), "report-shot-"));
  const child = spawn(
    binary,
    [
      "--headless",
      "--no-sandbox",
      "--disable-gpu",
      "--hide-scrollbars",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );
  async function close() {
    child.kill("SIGKILL");
    await rm(profile, { recursive: true, force: true }).catch((error) =>
      console.warn("[report_shot] profile cleanup failed", error),
    );
  }
  try {
    const browserWs = await devtoolsUrl(child, timeoutMs);
    const pageWs = await firstPageWs(browserWs);
    const cdp = await connect(pageWs, timeoutMs);
    return {
      cdp,
      close: async () => {
        cdp.close();
        await close();
      },
    };
  } catch (error) {
    await close();
    throw error;
  }
}

/** The browser's ws:// address, from the line Chrome prints when it listens. */
function devtoolsUrl(child: ChildProcess, timeoutMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    let stderr = "";
    const timer = setTimeout(
      () =>
        reject(
          new Error(`report_shot: chrome did not start: ${stderr.slice(-300)}`),
        ),
      timeoutMs,
    );
    child.stderr?.on("data", (chunk) => {
      stderr += chunk;
      const match = /DevTools listening on (ws:\/\/\S+)/.exec(stderr);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("exit", (code) => {
      clearTimeout(timer);
      reject(
        new Error(`report_shot: chrome exited ${code}: ${stderr.slice(-300)}`),
      );
    });
  });
}

/** The blank page's own ws:// address, from the browser's /json/list. */
async function firstPageWs(browserWs: string): Promise<string> {
  const { host } = new URL(browserWs);
  const response = await fetch(`http://${host}/json/list`);
  const targets = (await response.json()) as Array<{
    type?: string;
    webSocketDebuggerUrl?: string;
  }>;
  const page = targets.find((target) => target.type === "page");
  if (!page?.webSocketDebuggerUrl) {
    throw new Error("report_shot: chrome has no page");
  }
  return page.webSocketDebuggerUrl;
}
