// Characterizes render-job.mjs before it is split: 600 seeded manifests run through it with
// Remotion faked (render-job-runner.test-fixture.mjs), and the digest pins every run's staged
// files, bundle and render calls, output metadata and printed path, or the error it threw.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const REMOTION = fileURLToPath(new URL("..", import.meta.url));
const DIGEST =
  "e6ac4154d8bb2df868ff28dbbd2c5eebb6872b2086abb898c66660bb228e4831";

test("render-job.mjs stages, bundles and renders 600 seeded manifests the same", () => {
  const digest = execFileSync(
    process.execPath,
    ["test/render-job-runner.test-fixture.mjs", "render-job.mjs", "600"],
    { cwd: REMOTION, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
  ).trim();
  expect(digest).toBe(DIGEST);
}, 60_000);
