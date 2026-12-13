/** Conference links on a Google event: find, classify, request (Meet) or add (Zoom). */

export function extractConferenceUrl(event) {
  const hangout = String(event?.hangoutLink || "").trim();
  if (hangout) {
    return hangout;
  }
  const entries = event?.conferenceData?.entryPoints || [];
  const video =
    entries.find((e) => e?.entryPointType === "video" && e?.uri) ||
    entries.find((e) => e?.uri);
  if (video?.uri) {
    return String(video.uri);
  }
  const location = String(event?.location || "");
  const locMatch = location.match(/https?:\/\/\S+/i);
  if (locMatch) {
    return locMatch[0];
  }
  const description = String(event?.description || "");
  const descMatch = description.match(
    /https?:\/\/(?:[\w.-]+\.)?(?:zoom\.(?:us|com)\/\S+|meet\.google\.com\/\S+)/i,
  );
  return descMatch ? descMatch[0].replace(/[)\].,;]+$/, "") : null;
}

export function conferenceKindFromUrl(url) {
  const value = String(url || "").toLowerCase();
  if (value.includes("zoom.us") || value.includes("zoom.com")) {
    return "zoom";
  }
  if (value.includes("meet.google.com")) {
    return "meet";
  }
  if (
    value.includes("teams.microsoft.com") ||
    value.includes("teams.live.com")
  ) {
    return "teams";
  }
  return url ? "other" : "none";
}

export function eventDurationMinutes(event, fallback = 60) {
  const start = Date.parse(event?.start?.dateTime || "");
  const end = Date.parse(event?.end?.dateTime || "");
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return fallback;
  }
  return Math.max(15, Math.round((end - start) / 60_000));
}

export function resolveRequestedConference(args) {
  const raw = String(
    args?.conference_type || args?.conference || args?.video_type || "",
  )
    .trim()
    .toLowerCase();
  if (raw === "none" || raw === "off" || args?.add_conference === false) {
    return "none";
  }
  if (/zoom|זום/.test(raw)) {
    return "zoom";
  }
  if (/meet|google|גוגל/.test(raw)) {
    return "meet";
  }
  if (
    args?.add_conference === true ||
    args?.add_video === true ||
    args?.add_meet === true
  ) {
    return "meet";
  }
  return "none";
}

export function buildMeetConferenceData(requestId) {
  return {
    createRequest: {
      requestId: String(requestId || crypto.randomUUID()),
      conferenceSolutionKey: { type: "hangoutsMeet" },
    },
  };
}

export function applyZoomLinkToEvent(event, joinUrl) {
  const url = String(joinUrl || "").trim();
  const description = String(event?.description || "");
  const already = description.includes(url);
  return {
    location: url || event?.location || "",
    description:
      already || !url
        ? description
        : `${description}${description ? "\n\n" : ""}Zoom: ${url}`,
  };
}
