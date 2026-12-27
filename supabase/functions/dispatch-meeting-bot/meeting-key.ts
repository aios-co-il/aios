// Names the meeting behind a link, so two links to one meeting compare equal
// whatever their host, passcode or wrapper (a Google Calendar redirect) is.
import { zoomMeetingIds } from "../_shared/calendar-recording-match/match-text.ts";

const MEET_CODE = /meet\.google\.com\/([a-z]{3}-[a-z]{4}-[a-z]{3})/i;
const TEAMS_SHORT = /teams\.(?:microsoft|live)\.com\/meet\/(\w+)/i;
const TEAMS_THREAD = /meetup-join\/19(?::|%3a)meeting_([\w-]+)/i;

/** The meeting's own id when the link carries one, else the whole link. */
export function meetingKey(meetingUrl: string): string {
  const link = decoded(meetingUrl);
  const [zoomId] = zoomMeetingIds(link);
  if (zoomId) {
    return `zoom:${zoomId}`;
  }
  const meetCode = link.match(MEET_CODE)?.[1];
  if (meetCode) {
    return `meet:${meetCode.toLowerCase()}`;
  }
  const teamsId = link.match(TEAMS_SHORT)?.[1] ?? link.match(TEAMS_THREAD)?.[1];
  return teamsId ? `teams:${teamsId}` : link;
}

/** The link percent-decoded, or as it came when its encoding is broken. */
function decoded(url: string): string {
  try {
    return decodeURIComponent(url);
  } catch {
    return url;
  }
}
