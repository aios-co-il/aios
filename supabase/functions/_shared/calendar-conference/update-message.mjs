/** The Hebrew message Carmen gets after updating an event. */

export function buildUpdateMessage({
  conferenceType,
  appliedConference,
  zoom_status,
  attendeesChanged,
}) {
  const parts = ["האירוע עודכן"];
  if (appliedConference === "meet") {
    parts.push("נוסף קישור Google Meet");
  }
  if (appliedConference === "zoom") {
    parts.push("נוסף קישור Zoom");
  }
  if (
    conferenceType === "zoom" &&
    appliedConference !== "zoom" &&
    zoom_status
  ) {
    parts.push(zoom_status);
  }
  if (attendeesChanged) {
    parts.push("נוספו מוזמנים בלי להסיר קיימים");
  }
  parts.push("כל המשתתפים קיבלו מייל עדכון");
  return `${parts.join(" — ")}.`;
}
