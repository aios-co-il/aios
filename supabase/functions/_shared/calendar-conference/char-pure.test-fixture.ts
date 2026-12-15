/** The pure calls of the calendar-conference characterization, each result or throw kept. */
import { pick } from "../testing/seeded.ts";
import * as cc from "../calendar-conference.mjs";
import {
  seededArgs,
  seededAttendees,
  seededEvent,
  seededNamed,
  seededUrl,
} from "./char-inputs.test-fixture.ts";

/** The result, or the error it threw: a throw is behaviour too. */
export function t(f: () => unknown): unknown {
  try {
    return f();
  } catch (e) {
    return { threw: String((e as Error).message) };
  }
}

export async function ta(f: () => Promise<unknown>): Promise<unknown> {
  try {
    return await f();
  } catch (e) {
    return { threw: String((e as Error).message) };
  }
}

export function pureCalls(r: () => number): Record<string, unknown> {
  const args = seededArgs(r);
  const event = seededEvent(r);
  const extra = cc.collectExtraAttendeeEmails(args);
  const url = seededUrl(r);
  return {
    args,
    extra,
    none: t(() =>
      cc.collectExtraAttendeeEmails(pick(r, [undefined, null, {}])),
    ),
    normalized: t(() =>
      cc.normalizeEmail(pick(r, [" X@Y.Co ", "x@y", null, 5])),
    ),
    merged: t(() =>
      cc.mergeAttendees(seededAttendees(r), extra, seededNamed(r)),
    ),
    mergedNoNamed: t(() =>
      cc.mergeAttendees(seededAttendees(r), pick(r, [extra, null])),
    ),
    primary: t(() =>
      cc.mergeNamedPrimaryAttendee(
        pick(r, ["p@x.co", "a@x.co", "bad"]),
        pick(r, [undefined, "", "Primary"]),
        extra,
        pick(r, [undefined, null, seededNamed(r)]),
      ),
    ),
    conferenceUrl: t(() => cc.extractConferenceUrl(pick(r, [event, null, {}]))),
    kind: t(() => cc.conferenceKindFromUrl(url)),
    duration: t(() => cc.eventDurationMinutes(event, pick(r, [undefined, 30]))),
    requested: t(() => cc.resolveRequestedConference(pick(r, [args, null]))),
    meet: t(() =>
      cc.buildMeetConferenceData(pick(r, [undefined, "", "req-1", 42])),
    ),
    zoomLink: t(() =>
      cc.applyZoomLinkToEvent(
        pick(r, [event, null, { description: "x https://zoom.us/j/1" }]),
        pick(r, ["https://zoom.us/j/1", " ", undefined]),
      ),
    ),
    patchUrl: t(() =>
      cc.googleEventPatchUrl(
        pick(r, ["e1", "a b/c", 7]),
        pick(r, [undefined, { conference: true }, { conference: false }]),
      ),
    ),
    summary: t(() =>
      cc.summarizeEventResult(
        pick(r, [event, null]),
        pick(r, [undefined, { extra: 1 }]),
      ),
    ),
    unavailable: cc.zoomUnavailableMessage(),
  };
}
