// The ManyChat side of a meeting notification: the meeting's custom fields
// on the subscriber, then the meeting flow (sendFlow, else triggerFlow).

/** The meeting details the request names. */
export interface MeetingDetails {
  contactName?: string;
  meetingDate?: string;
  meetingTime?: string;
  meetingLocation?: string;
}

type FieldUpdate = { field_id: number; field_value: string };

/** The custom-field writes the integration's settings and the meeting allow. */
export function meetingFieldUpdates(
  customFieldIds: Record<string, string | undefined>,
  meeting: MeetingDetails,
): Array<FieldUpdate> {
  const fieldUpdates: Array<FieldUpdate> = [];
  const pairs: Array<[string, string | undefined]> = [
    ["meeting_date", meeting.meetingDate],
    ["meeting_time", meeting.meetingTime],
    ["meeting_location", meeting.meetingLocation],
    ["contact_name", meeting.contactName],
  ];
  for (const [key, value] of pairs) {
    const fieldId = customFieldIds[key];
    if (fieldId && value) {
      fieldUpdates.push({ field_id: parseInt(fieldId), field_value: value });
    }
  }
  return fieldUpdates;
}

/** One POST to a ManyChat API address with the tenant's key. */
function manychatPost(url: string, apiKey: string, body: unknown) {
  return fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

/** Sets each field; a failed one is logged and the rest still go. */
export async function setMeetingFields(
  apiKey: string,
  subscriberId: string,
  fieldUpdates: Array<FieldUpdate>,
) {
  for (const fieldUpdate of fieldUpdates) {
    const fieldResponse = await manychatPost(
      "https://api.manychat.com/fb/subscriber/setCustomField",
      apiKey,
      {
        subscriber_id: subscriberId,
        field_id: fieldUpdate.field_id,
        field_value: fieldUpdate.field_value,
      },
    );
    if (!fieldResponse.ok) {
      const errorText = await fieldResponse.text();
      console.error("Failed to set custom field:", errorText);
    }
  }
}

/** Null when the flow started, else the last failure's text. */
export async function triggerMeetingFlow(
  apiKey: string,
  subscriberId: string,
  triggerName: string,
): Promise<string | null> {
  const flow = { subscriber_id: subscriberId, flow_ns: triggerName };
  const triggerResponse = await manychatPost(
    "https://api.manychat.com/fb/sending/sendFlow",
    apiKey,
    flow,
  );
  if (triggerResponse.ok) {
    return null;
  }
  const errorText = await triggerResponse.text();
  console.error("Failed to trigger automation:", errorText);

  // If flow not found, try with external trigger endpoint
  const externalTriggerResponse = await manychatPost(
    "https://api.manychat.com/fb/subscriber/triggerFlow",
    apiKey,
    flow,
  );
  if (externalTriggerResponse.ok) {
    return null;
  }
  const extErrorText = await externalTriggerResponse.text();
  console.error("External trigger also failed:", extErrorText);
  return extErrorText;
}
