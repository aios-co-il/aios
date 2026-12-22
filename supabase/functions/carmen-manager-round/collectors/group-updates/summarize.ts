/**
 * Digests the gated windows: one model call per window while the run's call
 * cap and the round's time and API budget allow, a few at a time (no money
 * limit: each call is logged under the tenant and counted in the run's
 * stats). Only the model can tell a card event (digest.ts) from routine
 * talk, so a window without a usable answer gets no digest: nothing is
 * drafted, and the collector leaves its watermark for the next run. Known
 * items are dropped against today's card. A call or meeting the group
 * reports as held (contact.ts) makes the digest material.
 */
import type { RoundBudget } from "../../budget.ts";
import { createLlmMeter, type LlmMeter } from "../chat/llm-meter.ts";
import { type AskModel, MODEL_CALL_MS } from "./ask-model.ts";
import {
  type CardEntry,
  todaysEntries,
  weeklyUpdateSince,
} from "./card-entries.ts";
import {
  type ContactClaim,
  parseContactClaim,
  type PastContact,
  pastContact,
  withContact,
} from "./contact.ts";
import { dropKnownItems, isMostlyIn } from "./dedupe.ts";
import {
  type Digest,
  type DigestItem,
  parseDigest,
  parseJson,
} from "./digest.ts";
import { digestPrompt, shownMessage } from "./prompt.ts";
import type { GroupWindow } from "./windows.ts";

export type SummarizePorts = {
  /** The model call; null in previews, which digest nothing. */
  ask: AskModel | null;
};

export type WindowDigest = {
  window: GroupWindow;
  digest: Digest;
  dropped: number;
  /** A call or meeting the group reports as held, drafted for approval. */
  contact: PastContact | null;
};

/** At most this many model calls per tenant run, CONCURRENCY at a time. */
const MAX_CALLS = 40;
const CONCURRENCY = 4;

/** A digest per window the model answered for, and the LLM use of the run. */
export async function digestWindows(
  windows: Array<GroupWindow>,
  entries: Array<CardEntry>,
  ports: SummarizePorts,
  run: { budget: RoundBudget; now: Date },
): Promise<{
  digests: Array<WindowDigest>;
  llm: { calls: number; costUsd: number };
}> {
  const meter = createLlmMeter();
  const digests: Array<WindowDigest> = [];
  for (let i = 0; i < windows.length; i += CONCURRENCY) {
    const batch = windows.slice(i, i + CONCURRENCY);
    const answered = await Promise.all(
      batch.map((window) => digestOne(window, entries, ports, meter, run)),
    );
    digests.push(...answered.flatMap((digest) => digest ?? []));
  }
  return { digests, llm: meter.usage() };
}

/** The model's digest with known items dropped, or null without a usable answer. */
async function digestOne(
  window: GroupWindow,
  entries: Array<CardEntry>,
  ports: SummarizePorts,
  meter: LlmMeter,
  run: { budget: RoundBudget; now: Date },
): Promise<WindowDigest | null> {
  if (!ports.ask || !mayAsk(meter, run.budget)) {
    return null;
  }
  const today = todaysEntries(entries, window.clientId, run.now);
  const answer = await ask(ports.ask, meter, digestPrompt(window, today));
  if (!answer) {
    return null;
  }
  const contact = pastContact(window, answer.claim);
  const { digest, dropped } = dropKnownItems(answer.digest, {
    today,
    weeklyUpdateKnown: (item) =>
      weeklyUpdateSince(entries, window.clientId, sentAt(window, item)),
  });
  return { window, digest: withContact(digest, contact), dropped, contact };
}

/**
 * When the item's message was sent: a window can span days, so a report is
 * compared with the card at its own time. Without a line, or when the line's
 * message does not hold the item's words, the last message's: that may draft
 * a known report again, but never hides a new one.
 */
function sentAt(window: GroupWindow, item: DigestItem): string {
  const message =
    item.line === undefined ? undefined : shownMessage(window, item.line);
  return message && isMostlyIn(item.text, message.text)
    ? message.at
    : window.last.at;
}

/** Room for one more call in the run cap and the round budget. */
function mayAsk(meter: LlmMeter, budget: RoundBudget): boolean {
  return (
    meter.usage().calls < MAX_CALLS &&
    budget.hasTime(MODEL_CALL_MS) &&
    budget.takeApiCall()
  );
}

/**
 * One counted call: its digest and contact claim. A failed, late or
 * malformed answer is null and logged, so a broken model shows in the logs.
 */
async function ask(
  askModel: AskModel,
  meter: LlmMeter,
  prompt: string,
): Promise<{ digest: Digest; claim: ContactClaim | null } | null> {
  const { text, costUsd } = await askModel(prompt);
  meter.add(costUsd);
  const digest = parseDigest(text);
  if (!digest) {
    console.warn(
      `[carmen-manager-round] group digest: no usable model answer (${text === null ? "none" : "malformed"}); the window waits for the next run`,
    );
    return null;
  }
  return { digest, claim: parseContactClaim(parseJson(text)?.contact) };
}
