/**
 * One queued claude_send_as send, through the sender function of its line:
 * the text first, then each file. The sender function
 * records each message in chat_messages. A 202 from a sender means the line
 * did not confirm; the send is then "unknown" and never repeated.
 */

/** The claude_send_as_log row the handler claimed. */
export type QueuedSend = {
  id: string;
  tenant_id: string;
  integration_id: string;
  chat_id: string;
  content: string;
  files: Array<string>;
  /** Who queued it; "approval:<id>" for an approved send_message. */
  requested_by?: string | null;
};

/** The line the send goes out from. */
export type SendLine = {
  integrationType: string;
  senderUserId: string;
  /** whatsapp_groups.id of the chat when it is a group of the line's tenant. */
  groupId: string | null;
  /** The approved queue row that proves this send (approval-stamp.ts). */
  approvalId?: string | null;
};

export type FunctionResult = { status: number; body: Record<string, unknown> };

export type CallFunction = (
  name: string,
  body: Record<string, unknown>,
) => Promise<FunctionResult>;

export type SendOutcome = {
  status: "sent" | "failed" | "unknown";
  providerMessageId: string | null;
  error: string | null;
};

const TEXT_FUNCTION: Record<string, string> = {
  manus_wa: "send-manus-wa-message",
  green_api: "send-green-api-message",
};

const FILE_FUNCTION: Record<string, string> = {
  manus_wa: "send-manus-wa-file",
  green_api: "send-green-api-file",
};

/** Sends the text and files of `send` from `line`; stops at the first part that does not go out. */
export async function sendQueued(
  send: QueuedSend,
  line: SendLine,
  callFunction: CallFunction,
): Promise<SendOutcome> {
  const textFn = TEXT_FUNCTION[line.integrationType];
  if (!textFn) {
    return failed(`line type ${line.integrationType} cannot send`);
  }
  if (send.files.length && !FILE_FUNCTION[line.integrationType]) {
    return failed(`line type ${line.integrationType} cannot send files`);
  }
  if (send.chat_id.endsWith("@g.us") && !line.groupId) {
    return failed("the group is not one of the line tenant's WhatsApp groups");
  }

  const target = {
    tenantId: send.tenant_id,
    integrationId: send.integration_id,
    senderUserId: line.senderUserId,
    ...(line.groupId
      ? { groupId: line.groupId }
      : { phoneNumber: send.chat_id }),
    ...(line.approvalId
      ? { sendKind: "approved_send", sendRef: line.approvalId }
      : { sendKind: "owner_send", sendRef: `claude_send_as:${send.id}` }),
  };

  const ids: Array<string> = [];
  if (send.content.trim()) {
    const text = await callFunction(textFn, {
      ...target,
      message: send.content,
    });
    const outcome = readResult(text);
    if (outcome.status !== "sent") {
      return outcome;
    }
    ids.push(outcome.providerMessageId ?? "");
  }
  for (const [index, fileUrl] of send.files.entries()) {
    const file = await callFunction(FILE_FUNCTION[line.integrationType], {
      ...target,
      fileUrl,
      filename: fileUrl.split("/").pop()?.split("?")[0] || null,
    });
    const outcome = readResult(file);
    if (outcome.status !== "sent") {
      return {
        ...outcome,
        providerMessageId: ids.join(",") || null,
        error: `${index} of ${send.files.length} files went out, then: ${outcome.error}`,
      };
    }
    ids.push(outcome.providerMessageId ?? "");
  }
  return {
    status: "sent",
    providerMessageId: ids.filter(Boolean).join(",") || null,
    error: null,
  };
}

/** A sender function's answer as an outcome. */
function readResult(result: FunctionResult): SendOutcome {
  const id = result.body.messageId ?? result.body.idMessage ?? null;
  if (result.status === 202) {
    return {
      status: "unknown",
      providerMessageId: null,
      error: String(result.body.error ?? "the line did not confirm the send"),
    };
  }
  if (
    result.status >= 200 &&
    result.status < 300 &&
    result.body.success !== false
  ) {
    return {
      status: "sent",
      providerMessageId: id === null ? null : String(id),
      error: null,
    };
  }
  return failed(
    String(result.body.error ?? `sender answered ${result.status}`),
  );
}

function failed(error: string): SendOutcome {
  return { status: "failed", providerMessageId: null, error };
}
