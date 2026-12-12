/* eslint-disable @typescript-eslint/no-explicit-any -- client rows come untyped from several lists */
import type { MeetingContact } from "./types";

/** The primary contact and every extra contact, with or without an email. */
export function buildMeetingContacts(
  client: any,
  clientContacts: Array<any> | null | undefined,
): Array<MeetingContact> {
  const contacts: Array<MeetingContact> = [];
  // Always add the primary contact
  contacts.push({
    email: client.email || null,
    name: client.contact_name || client.name,
    source: "ראשי",
  });
  // Add all non-primary contacts
  clientContacts?.forEach((c: any) => {
    contacts.push({
      email: c.email || null,
      name: c.contact_name,
      source: c.role || "נוסף",
    });
  });
  return contacts;
}

/** One time slot as the meeting scheduler lists it. */
interface Slot {
  time: string;
  available: boolean;
}

/** Whether the chosen start or end time clashes with the calendar. */
export function meetingHasConflict(
  meetingTime: string,
  meetingEndTime: string,
  timeSlots: Array<Slot>,
  endTimeSlots: Array<Slot>,
): boolean {
  const startConflict =
    !!meetingTime &&
    timeSlots.some((s) => s.time === meetingTime && !s.available);
  const endConflict =
    !!meetingEndTime &&
    endTimeSlots.some((s) => s.time === meetingEndTime && !s.available);
  return startConflict || endConflict;
}
