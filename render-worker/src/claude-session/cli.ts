import { execFile } from "node:child_process";
import type { ExecFileException } from "node:child_process";

/** Shorter than the 20 s the edge function waits for a claimed message. */
const SEND_TIMEOUT_MS = 15_000;
const SESSION_ID = /^session_[A-Za-z0-9]+$/;
/** The line the CLI prints once the session has the message. */
const SENT = "Sent to cloud session";

/** Sends one message into a cloud session; rejects when it was not sent. */
export type SendToCloudSession = (args: {
  sessionId: string;
  prompt: string;
}) => Promise<void>;

/** Runs a command and resolves with what it printed, whatever its exit code. */
export type RunCommand = (
  file: string,
  args: Array<string>,
  timeoutMs: number,
) => Promise<{ stdout: string; stderr: string; failure: string | null }>;

/**
 * Sends a follow-up with `claude -p <prompt> --cloud <session>`. The CLI only hands the message
 * over and exits; the session answers on its own. Anything but the CLI's "sent" line counts as
 * not sent, so an answer the worker cannot read starts a new session instead of losing the message.
 */
export function cloudSessionSender(
  run: RunCommand = runCommand,
): SendToCloudSession {
  return async ({ sessionId, prompt }) => {
    // Both values become command-line arguments; neither may read as an option.
    if (!SESSION_ID.test(sessionId)) {
      throw new Error("not a cloud session id");
    }
    if (!prompt.trim() || prompt.startsWith("-")) {
      throw new Error("the prompt is empty or starts with a dash");
    }
    const { stdout, stderr, failure } = await run(
      "claude",
      ["-p", prompt, "--cloud", sessionId],
      SEND_TIMEOUT_MS,
    );
    // The CLI can print the line and then exit badly or hit the timeout: the session has the
    // message, and reporting a failure would start a second delivery through a new session.
    // What the CLI printed comes first: the caller keeps only the start of the error.
    if (!stdout.includes(SENT)) {
      throw new Error(
        [stderr.trim(), stdout.trim(), failure].filter(Boolean).join(" | ") ||
          "the CLI printed nothing",
      );
    }
  };
}

export const sendToCloudSession: SendToCloudSession = cloudSessionSender();

/** execFile as a promise that keeps the output of a failed or timed-out run. */
export function runCommand(
  file: string,
  args: Array<string>,
  timeoutMs: number,
): ReturnType<RunCommand> {
  return new Promise((resolve) => {
    execFile(
      file,
      args,
      { timeout: timeoutMs, maxBuffer: 1024 * 1024 },
      (error, stdout, stderr) =>
        resolve({ stdout, stderr, failure: error ? runFailure(error) : null }),
    );
  });
}

/**
 * How a run failed, without the command line: execFile's own message repeats every argument,
 * so the prompt would fill the stored error and hide what the CLI printed.
 */
export function runFailure(error: ExecFileException): string {
  if (error.killed) {
    return "the CLI timed out";
  }
  if (typeof error.code === "string") {
    return `the CLI did not start (${error.code})`;
  }
  if (error.signal) {
    return `the CLI was stopped by ${error.signal}`;
  }
  return `the CLI exited with code ${error.code ?? "unknown"}`;
}
