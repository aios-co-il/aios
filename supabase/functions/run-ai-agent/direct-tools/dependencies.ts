// What handleDirectTool calls outside itself; tests replace each one.
import type { ToolExecutor } from "../tool-execution/route.ts";
import type { ApprovalNotifier } from "./queue-approval.ts";
import type { DirectSender } from "./direct-send.ts";
import type { peerSendNeedsProof } from "./peer-send-proof.ts";

export interface DirectToolDependencies {
  executeTool: ToolExecutor;
  /** Tells David a queued call waits for him; tests leave it out. */
  notifyApproval?: ApprovalNotifier;
  /** Whether the caller is Carmen under another name (peer-caller.ts); tests replace it. */
  runsAsCarmen?: (caller: string) => boolean;
  /** Whether Lilo's send must keep the queue's proof (peer-send-proof.ts); tests replace it. */
  peerSendNeedsProof?: typeof peerSendNeedsProof;
  /** Wraps a send_message that skips the queue; tests leave it out. */
  directSend?: DirectSender;
}
