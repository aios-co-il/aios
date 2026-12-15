import { spawn } from "node:child_process";

/** Runs ffmpeg with these arguments; rejects with the end of its stderr when it fails. */
export function ffmpeg(args: Array<string>) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn("ffmpeg", args, {
      stdio: ["ignore", "ignore", "pipe"],
    });
    let stderr = "";
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`ffmpeg ${code}: ${stderr.slice(-600)}`)),
    );
  });
}
