// Shared Carmen WhatsApp session handler used by both green-api-webhook and manus-wa-webhook.
// Encapsulates: trigger keyword detection, session lifecycle, agent invocation, and
// optional filtering by a configured integration (carmen_integration_id).
//
// Replies go out through the Carmen automation's send step (sendCarmenReplyViaActionStep).
// Session identity is the WhatsApp chat JID (see carmen-session-identity.ts): one
// group / one private chat = one session. Phone is last-speaker metadata only.

// The webhooks, run-agent-task and project routes import these from this path.
export { handleCarmenMessage } from "./carmen/whatsapp-session/handle-message.ts";
export { findCarmenSessionAutomation } from "./carmen/whatsapp-session/session-automation.ts";
export { groupMessageInvokesCarmen } from "./carmen/whatsapp-session/group-invocation.ts";
export { findCarmenAgent } from "./carmen/whatsapp-session/find-carmen-agent.ts";
export { fetchKnownEntityNames } from "./carmen/whatsapp-session/known-entities.ts";
export { sendCarmenReplyViaActionStep } from "./carmen/whatsapp-session/reply-send.ts";
export { runCarmenAI } from "./carmen/whatsapp-session/run-ai.ts";
export type { CarmenContext } from "./carmen/whatsapp-session/contracts.ts";
