import type { PhoneToolName } from "./request.ts";

/**
 * Where each thing the phone app can do is asked for from outside it: the tool that Carmen, Lilo
 * and a member's own Claude have for it, or why it stays in the app. David's rule (2027-01-01):
 * nothing may be usable from one place only, so a new phone tool can't merge without a line here.
 */
export const ELSEWHERE: Record<
  PhoneToolName,
  { tool: string } | { onlyInApp: string }
> = {
  set_reminder: { tool: "ring_phone_reminder" },
  cancel_reminder: { tool: "cancel_phone_ring" },
  // The sound is picked for each ring.
  set_reminder_sound: { tool: "ring_phone_reminder" },
  open_app: { tool: "run_on_phone" },
  media_control: { tool: "run_on_phone" },
  turn_on_gps: { tool: "run_on_phone" },
  tidy_phone: { tool: "run_on_phone" },
  navigate: { tool: "get_navigation_link" },
  share_call_recording: {
    onlyInApp: "the recording is a file on the phone; a request for it follows",
  },
  open_file: {
    onlyInApp: "the file is on the phone; a request for it follows",
  },
  print_file: {
    onlyInApp: "the file is on the phone; a request for it follows",
  },
  find_contact: {
    onlyInApp: "would send the phone's contacts to the server: David decides",
  },
  call_phone: {
    onlyInApp: "a call needs the person's own yes; a dialer screen follows",
  },
};
