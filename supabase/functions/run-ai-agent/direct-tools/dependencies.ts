// What handleDirectTool calls outside itself; tests replace each one.
import type { ToolExecutor } from "../tool-execution/route.ts";
import type { ApprovalNotifier } from "./queue-approval.ts";
import type { ApprovalRunner } from "./chat-approved-ads.ts";
import type { DirectSender } from "./direct-send.ts";

export interface DirectToolDependencies {
  executeTool: ToolExecutor;
  /** Tells David a queued call waits for him; tests leave it out. */
  notifyApproval?: ApprovalNotifier;
  /** Whether the caller is Carmen under another name (peer-caller.ts); tests replace it. */
  runsAsCarmen?: (caller: string) => boolean;
  /** Wraps a send_message that skips the queue; tests leave it out. */
  directSend?: DirectSender;
  /** Runs the row an approved-in-chat ad call queued (chat-approved-ads.ts); tests replace it. */
  runApproval?: ApprovalRunner;
}
