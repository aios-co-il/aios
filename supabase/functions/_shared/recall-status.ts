// Maps a Recall bot webhook event to the meeting_bot_sessions status.
export function mapRecallEventToStatus(event: string): string | null {
  switch (event) {
    case "bot.joining_call":
      return "joining";
    case "bot.in_waiting_room":
      return "waiting_room";
    case "bot.in_call_recording":
    case "bot.in_call_not_recording":
    case "bot.recording_permission_allowed":
      return "in_meeting";
    case "bot.call_ended":
    case "bot.done":
      return "processing";
    case "bot.fatal":
      return "failed";
    default:
      return null;
  }
}
