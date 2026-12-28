import { assertEquals, assertNotEquals } from "jsr:@std/assert@1";
import { meetingKey } from "./meeting-key.ts";

const SAME_MEETING: Array<[string, string, string]> = [
  [
    "Zoom on another host, without its passcode",
    "https://us06web.zoom.us/j/89251601380?pwd=COsZ.1",
    "https://zoom.us/j/89251601380",
  ],
  [
    "Teams wrapped in a Google Calendar redirect",
    "https://teams.microsoft.com/meet/3907935849852048?p=520y",
    "https://www.google.com/url?q=https://teams.microsoft.com/meet/3907935849852048?p%3D520y&sa=D&source=calendar",
  ],
  [
    "a Teams thread link, encoded or not",
    "https://teams.microsoft.com/l/meetup-join/19%3ameeting_AbC-1%40thread.v2/0?context=x",
    "https://teams.microsoft.com/l/meetup-join/19:meeting_AbC-1@thread.v2/0",
  ],
  [
    "Meet with a user parameter",
    "https://meet.google.com/abc-defg-hij?authuser=1",
    "https://meet.google.com/ABC-defg-hij",
  ],
];

for (const [name, one, other] of SAME_MEETING) {
  Deno.test(`one key for ${name}`, () => {
    assertEquals(meetingKey(one), meetingKey(other));
  });
}

Deno.test("different meetings get different keys", () => {
  const keys = [
    "https://zoom.us/j/1",
    "https://zoom.us/j/2",
    "https://zoom.us/my/david",
    "https://zoom.us/my/dani",
    "https://teams.microsoft.com/meet/1",
    "https://teams.microsoft.com/dl/launcher/launcher.html?url=a",
    "https://teams.microsoft.com/dl/launcher/launcher.html?url=b",
  ].map(meetingKey);
  assertEquals(new Set(keys).size, keys.length);
});

Deno.test("a link with broken encoding is kept whole", () => {
  assertNotEquals(
    meetingKey("https://teams.microsoft.com/x?a=%E0%A4%A"),
    meetingKey("https://teams.microsoft.com/y?a=%E0%A4%A"),
  );
});
