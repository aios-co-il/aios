import { describe, expect, test } from "vitest";
import { cloudSessionSender, runFailure } from "../src/claude-session/cli.ts";
import type { RunCommand } from "../src/claude-session/cli.ts";
import type { ExecFileException } from "node:child_process";

/** A CLI that prints the given output, recording how it was called. */
function fakeCli(answer: Partial<Awaited<ReturnType<RunCommand>>>) {
  const calls: Array<{ file: string; args: Array<string> }> = [];
  async function run(
    ...[file, args]: Parameters<RunCommand>
  ): ReturnType<RunCommand> {
    calls.push({ file, args });
    return { stdout: "", stderr: "", failure: null, ...answer };
  }
  return { run, calls };
}

const message = { sessionId: "session_01AbC", prompt: "[AIOS] שלום" };

describe("cloudSessionSender", () => {
  test("sends the prompt to the session with the Claude CLI", async () => {
    const { run, calls } = fakeCli({
      stdout:
        "Sent to cloud session.\nSession ID: session_01AbC\nView: https://claude.ai/code/session_01AbC\n",
    });
    await cloudSessionSender(run)(message);
    expect(calls).toEqual([
      {
        file: "claude",
        args: ["-p", "[AIOS] שלום", "--cloud", "session_01AbC"],
      },
    ]);
  });

  test("an error the CLI prints counts as not sent, even with exit code 0", async () => {
    const { run } = fakeCli({
      stdout:
        "Error: failed to send message to cloud session session_01AbC: Session expired. Please run /login to sign in again.",
    });
    await expect(cloudSessionSender(run)(message)).rejects.toThrow(
      /Session expired/,
    );
  });

  test("a run that printed the sent line counts as sent even when it then fails", async () => {
    const { run } = fakeCli({
      stdout: "Sent to cloud session.\n",
      failure: "Command failed: timed out",
    });
    await expect(cloudSessionSender(run)(message)).resolves.toBeUndefined();
  });

  test("a failed or timed-out run counts as not sent", async () => {
    const { run } = fakeCli({ failure: "Command failed: spawn claude ENOENT" });
    await expect(cloudSessionSender(run)(message)).rejects.toThrow(/ENOENT/);
  });

  test("what the CLI printed leads the error, ahead of the exit summary", async () => {
    const { run } = fakeCli({
      stderr: "Error: session not found",
      failure: "the CLI exited with code 1",
    });
    await expect(cloudSessionSender(run)(message)).rejects.toThrow(
      /^Error: session not found \| the CLI exited with code 1$/,
    );
  });

  test("output the worker does not recognise counts as not sent", async () => {
    const { run } = fakeCli({ stdout: "" });
    await expect(cloudSessionSender(run)(message)).rejects.toThrow(
      /printed nothing/,
    );
  });

  test("values that would read as CLI options never reach the CLI", async () => {
    const { run, calls } = fakeCli({ stdout: "Sent to cloud session." });
    const send = cloudSessionSender(run);
    await expect(
      send({ ...message, sessionId: "--dangerously-skip-permissions" }),
    ).rejects.toThrow(/session id/);
    await expect(send({ ...message, prompt: "--help" })).rejects.toThrow(
      /dash/,
    );
    await expect(send({ ...message, prompt: "  " })).rejects.toThrow(/empty/);
    expect(calls).toEqual([]);
  });
});

describe("runFailure", () => {
  /** execFile's error for a run of `claude -p <prompt> --cloud <session>`. */
  function execError(fields: Partial<ExecFileException>): ExecFileException {
    return Object.assign(
      new Error("Command failed: claude -p שומעת אותי? --cloud session_01AbC"),
      fields,
    );
  }

  test("never repeats the command line, so the prompt cannot hide the CLI's output", () => {
    for (const error of [
      execError({ code: 1 }),
      execError({ killed: true, signal: "SIGTERM" }),
      execError({ code: "ENOENT" }),
      execError({ signal: "SIGKILL" }),
    ]) {
      expect(runFailure(error)).not.toMatch(/claude -p|שומעת/);
    }
  });

  test("names how the run ended", () => {
    expect(runFailure(execError({ code: 1 }))).toBe(
      "the CLI exited with code 1",
    );
    expect(runFailure(execError({ killed: true, signal: "SIGTERM" }))).toBe(
      "the CLI timed out",
    );
    expect(runFailure(execError({ code: "ENOENT" }))).toBe(
      "the CLI did not start (ENOENT)",
    );
  });
});
