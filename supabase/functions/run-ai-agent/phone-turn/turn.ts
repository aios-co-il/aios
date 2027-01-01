/**
 * A typed message that asks for something on the phone itself (ring at eight, open Waze, attach
 * the last call's recording) gets the tools a live call has. The model picks a tool, the stream
 * hands it to the app (`phone_calls`) and ends; the app runs it and sends the message again with
 * the result, until the model answers. Nothing is saved before that answer. It runs before any
 * project or own Claude, since neither can reach the phone, and leaves every other message to them.
 */
import type { RunState } from "../run/state.ts";
import { appConversation } from "../run/project-app-conversation.ts";
import { saveConversationTurn } from "../run/save-conversation-turn.ts";
import { replyKeyOf } from "../run/conversation-history.ts";
import { fastLaneTargets } from "../fast-lane/target.ts";
import { callerAddressLine } from "../../_shared/carmen/user-address.ts";
import { choosePhoneStep, type PhoneCall, type PhoneChoice } from "./ask.ts";
import { phoneInstructions } from "./instructions.ts";
import {
  MAX_STEPS,
  maybeForPhone,
  type PhoneRequest,
  phoneRequestOf,
} from "./request.ts";

/** The stream events the app reads (BrainStream in CarmenBrain.kt). */
export type PhoneEvent =
  | { type: "phone_calls"; calls: Array<PhoneCall> }
  /** The answer came from the phone's turn, so the next message may continue it. */
  | { type: "phone_answer" };

/** The phone turn's response, or nothing when the message is not for the phone. */
export async function answerPhoneTurn(
  run: RunState,
  choose: typeof chooseStep = chooseStep,
): Promise<Response | void> {
  const phone = phoneRequestOf(run.input.bodyJson);
  const message = String(run.command_text ?? "").trim();
  const userId = run.callerUserId;
  if (
    !phone ||
    !userId ||
    !run.input.emit ||
    !isTypedInApp(run) ||
    !maybeForPhone(message, phone)
  ) {
    return;
  }
  // Whoever takes the rest hears what was done, also when this turn fails (done-note.ts).
  run.phoneSteps = phone.steps;
  try {
    const caller = { channel: "app", userId } as const;
    // A chat that has no conversation yet gets one only with an answer from here: whoever takes
    // the message otherwise opens it (route-run-to-project.ts reads a new chat by that).
    const open = run.conversation_id
      ? await appConversation(run, caller)
      : null;
    const choice = await choose(run, phone, message, open?.history ?? []);
    console.log(
      `[phone] step ${phone.steps.length}: ${choice.kind === "calls" ? choice.calls.map((call) => call.name).join(",") : choice.kind}`,
    );
    if (choice.kind === "not_for_phone") {
      return;
    }
    if (choice.kind === "calls") {
      emit(run, { type: "phone_calls", calls: choice.calls });
      return reply(run, "");
    }
    const conversation = open ?? (await appConversation(run, caller));
    if (!conversation) {
      return;
    }
    await saveConversationTurn(run.supabase, {
      tenantId: run.resolvedTenantId,
      userId,
      conversationId: conversation.id,
      history: conversation.history,
      message: String(run.command_text),
      answer: choice.text,
      replyKey: replyKeyOf(run),
    });
    emit(run, { type: "phone_answer" });
    run.input.emit({ type: "token", content: choice.text });
    return reply(run, choice.text);
  } catch (error) {
    console.error("[phone] turn failed; the chat answers as usual", error);
  }
}

/** The person's own signed-in chat with the assistant, without pictures or a pinned mode. */
function isTypedInApp(run: RunState): boolean {
  const attachments = run.input.bodyJson.attachments;
  return (
    run.isCarmenAgent &&
    run.input.request.authKind === "user" &&
    run.input.surface === "internal_chat" &&
    !run.automationRun &&
    !run.pinSkillsOnly &&
    !run.task_mode &&
    !(Array.isArray(attachments) && attachments.length > 0)
  );
}

async function chooseStep(
  run: RunState,
  phone: PhoneRequest,
  message: string,
  history: Parameters<typeof choosePhoneStep>[1]["history"],
): Promise<PhoneChoice> {
  const [targets, addressLine] = await Promise.all([
    fastLaneTargets(run.supabase, run.resolvedTenantId, run.input.internalTail),
    callerAddressLine(run.supabase, run.callerUserId, run.callerName),
  ]);
  return await choosePhoneStep(targets, {
    instructions: phoneInstructions({
      agentName: run.agent.name || "כרמן",
      addressLine,
      steps: phone.steps,
      now: new Date(),
    }),
    history,
    message,
    // Out of rounds: it can only say what happened, or hand the message on.
    tools: phone.steps.length < MAX_STEPS ? phone.tools : [],
  });
}

function emit(run: RunState, event: PhoneEvent): void {
  run.input.emit?.(event);
}

function reply(run: RunState, output: string): Response {
  return new Response(
    JSON.stringify({ success: true, output, agent_name: run.agent.name }),
    {
      headers: {
        ...run.dependencies.corsHeaders,
        "Content-Type": "application/json",
      },
    },
  );
}
