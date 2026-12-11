// One text through ManyChat's sendContent, tagged ACCOUNT_UPDATE so it may
// go out of the 24-hour window.

export type ManychatReply = { ok: boolean; data: unknown };

/** Sends `message` to the subscriber; a reply that is not JSON throws. */
export async function sendManychatText(
  apiKey: string,
  subscriberId: string,
  channel: unknown,
  message: unknown,
): Promise<ManychatReply> {
  const response = await fetch(
    "https://api.manychat.com/fb/sending/sendContent",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        subscriber_id: subscriberId,
        data: {
          version: "v2",
          content: {
            type: channel,
            messages: [{ type: "text", text: message }],
          },
        },
        message_tag: "ACCOUNT_UPDATE",
      }),
    },
  );
  const data: unknown = await response.json();
  return { ok: response.ok, data };
}
