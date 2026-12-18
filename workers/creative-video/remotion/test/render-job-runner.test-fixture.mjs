// Runs render-job.mjs (argv[2]) on argv[3] seeded manifests with Remotion faked, and prints
// a sha-256 digest of what each run staged, bundled and rendered, or of the error it threw.
// Run from workers/creative-video/remotion, as the real worker does.
import { createHash } from "node:crypto";
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { register } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  MEDIA,
  MEDIA_MORE,
  manifestOf,
} from "./manifest-world.test-fixture.mjs";

register("./remotion-hooks.test-fixture.mjs", import.meta.url);

const [script, count] = process.argv.slice(2);
const scriptUrl = pathToFileURL(resolve(script)).href;

async function listed(dir) {
  const entries = await readdir(dir, { recursive: true }).catch(() => []);
  return entries.sort();
}

async function runOnce(seed) {
  const dir = await mkdtemp(join(tmpdir(), "render-job-"));
  const job = join(dir, "job");
  await mkdir(job);
  for (const name of [...MEDIA, ...MEDIA_MORE]) {
    await writeFile(join(job, name), name);
  }
  await writeFile(join(dir, "up.png"), "outside");
  const manifestPath = join(job, "manifest.json");
  await writeFile(manifestPath, JSON.stringify(manifestOf(seed)));
  const outputPath = join(dir, "out", "film.mp4");
  globalThis.renderJobCalls = [];
  process.argv = [process.argv[0], script, manifestPath, outputPath];
  const logged = [];
  const log = console.log;
  console.log = (...args) => logged.push(args);
  let result;
  try {
    await import(`${scriptUrl}?seed=${seed}`);
    result = {
      logged,
      calls: globalThis.renderJobCalls,
      staged: await listed(join(job, "public")),
      meta: JSON.parse(await readFile(`${outputPath}.json`, "utf8")),
    };
  } catch (error) {
    result = { error: String(error?.message ?? error) };
  } finally {
    console.log = log;
  }
  await rm(dir, { recursive: true, force: true });
  return JSON.stringify(result)
    .replaceAll(dir, "<dir>")
    .replaceAll(process.cwd(), "<remotion>");
}

const hash = createHash("sha256");
const outcomes = new Map();
for (let seed = 0; seed < Number(count); seed++) {
  const line = await runOnce(seed);
  hash.update(`${line}\n`);
  const kind = line.startsWith('{"error"') ? line.slice(0, 60) : "rendered";
  outcomes.set(kind, (outcomes.get(kind) ?? 0) + 1);
}
console.error(JSON.stringify([...outcomes].sort((a, b) => b[1] - a[1])));
console.log(hash.digest("hex"));
