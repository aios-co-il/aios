import {
  answerFor,
  answersFromArgs,
  answersFromMessage,
  briefAnswersOf,
  briefAsked,
  REFERENCE,
  unanswered,
  withBriefAnswers,
  withBriefAsked,
  withBriefReadTurn,
} from "./brief-answers.ts";
import { filmFromAnswers, styleFromAnswers } from "./brief-writeups.ts";
import { readRequest, referenceThisTurn, turnKey } from "./brief-reading.ts";
import { withoutUnpickedConcept } from "./concept-choice.ts";
import { tappedAnswers } from "./tapped-answers.ts";
import { FILM_CHOICES, STYLE_CHOICES } from "./briefing-choices.ts";
import { briefingGate } from "./briefing.ts";
import { type WorkshopDeps } from "./gate.ts";
import { type ImageProvider } from "./image-providers.ts";
import { chooseEngine } from "./brief-engine.ts";
import { lookOf, withLook } from "./look.ts";
import { isAutoMode } from "./workshop-mode.ts";

/**
 * The briefing before any picture work: the user's style and (when several are connected) engine.
 * Returns a gate with the questions to ask, or the payload with the look folded in.
 */
export async function briefProject(
  deps: WorkshopDeps,
  payload: Record<string, unknown>,
  args: Record<string, unknown>,
  options: {
    kind: "video" | "static";
    needsEngine: boolean;
    needsStyle?: boolean;
    /** Keeps new answers on the project even when the tool stops to ask more. */
    save?: (payload: Record<string, unknown>) => Promise<void>;
  },
): Promise<
  | { gate: Record<string, unknown> }
  | { payload: Record<string, unknown>; engine: ImageProvider | null }
> {
  const stored = lookOf(payload);
  const choice = await chooseEngine(deps, args, stored.engine);
  if ("gate" in choice) {
    return choice;
  }
  const { connected, asked, chosen } = choice;
  // The user's answers (taps or brief_answers) go into the project brief right away.
  const questions =
    options.kind === "video"
      ? [...STYLE_CHOICES.video, ...FILM_CHOICES]
      : STYLE_CHOICES.static;
  // Taps on Carmen's own buttons count too ("סגנון חזותי", "סגיר"): each topic is asked once.
  const fresh = {
    ...tappedAnswers(deps.lastAssistant ?? "", deps.userText ?? ""),
    ...answersFromMessage(
      deps.userText ?? "",
      unanswered(questions, briefAnswersOf(payload)),
    ),
    // A concept Carmen names counts only when the user picked it (concept-choice.ts).
    ...withoutUnpickedConcept(answersFromArgs(args.brief_answers), {
      userText: deps.userText ?? "",
      lastAssistant: deps.lastAssistant ?? "",
    }),
  };
  const reference = referenceThisTurn(args, deps.userText ?? "");
  if (reference && !answerFor(fresh, REFERENCE)) {
    fresh[REFERENCE] = reference.answer;
  }
  // A picture given in the message joins the look like the reference_urls Carmen passes, so the
  // pictures follow it; kept on the project even when the tool stops to ask.
  const referenceUrls = [
    ...(Array.isArray(args.reference_urls) ? args.reference_urls : []),
    ...(reference?.picture ? [reference.picture] : []),
  ];
  const briefed = withBriefAnswers(payload, fresh);
  const answers = briefAnswersOf(briefed);
  const writtenFilm =
    options.kind === "video" && !stored.film ? filmFromAnswers(answers) : null;
  const givenBible =
    typeof args.style_bible === "string" && args.style_bible.trim();
  const writtenStyle =
    options.needsStyle !== false && !stored.bible && !givenBible
      ? styleFromAnswers(answers, options.kind)
      : null;
  const written = {
    ...(writtenFilm && !args.film_brief ? { film_brief: writtenFilm } : {}),
    ...(writtenStyle ? { style_bible: writtenStyle } : {}),
  };
  const folded = withLook(briefed, {
    ...args,
    reference_urls: referenceUrls,
    engine: asked,
    ...written,
  });
  const look = lookOf(folded.payload);
  const gate = briefingGate({
    look,
    styleApproved:
      args.style_approved === true ||
      stored.bible.length > 0 ||
      Boolean(writtenStyle),
    connected,
    engine: chosen,
    kind: options.kind,
    needsEngine: options.needsEngine,
    needsStyle: options.needsStyle,
    answers,
    asked: briefAsked(payload),
    read: readRequest(payload, args, deps, Boolean(options.save)),
    auto: isAutoMode(payload),
  });
  if (gate) {
    // Shown to the user now: from the next turn Carmen may fill in what they leave open.
    const asking = typeof gate.say_to_user === "string" && gate.say_to_user;
    if (
      options.save &&
      (Object.keys(fresh).length > 0 ||
        writtenFilm ||
        writtenStyle ||
        asking ||
        gate.reading ||
        referenceUrls.length > 0)
    ) {
      let kept = withLook(briefed, {
        ...written,
        reference_urls: referenceUrls,
      }).payload;
      if (asking) {
        kept = withBriefAsked(kept);
      }
      if (gate.reading) {
        kept = withBriefReadTurn(kept, turnKey(deps));
      }
      await options.save(kept);
    }
    return { gate: gate as unknown as Record<string, unknown> };
  }
  return {
    payload: folded.payload,
    engine: chosen ?? (connected?.length === 1 ? connected[0] : null),
  };
}
