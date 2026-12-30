/** The WhatsApp messages to David among a run's calls. */
export function messagesToDavid(calls: Array<{ url: string }>) {
  return calls.filter((call) => call.url.endsWith("/claude_notify_david"));
}
