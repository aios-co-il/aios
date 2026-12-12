import { safeJson } from "../_shared/manychat/http.ts";
import { PHONE_CUSTOM_FIELD_NAME } from "./phone-field-name.ts";

// Set custom field value for a subscriber using field_name (this still works)
export async function setPhoneCustomField(
  apiKey: string,
  subscriberId: string,
  phoneValue: string,
): Promise<boolean> {
  try {
    const url = "https://api.manychat.com/fb/subscriber/setCustomFieldByName";
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        subscriber_id: subscriberId,
        field_name: PHONE_CUSTOM_FIELD_NAME,
        field_value: phoneValue,
      }),
    });

    const data = await safeJson(res);

    return data?.status === "success";
  } catch (e) {
    console.error("Error setting custom field:", e);
    return false;
  }
}

// Add tag to subscriber
export async function addTagToSubscriber(
  apiKey: string,
  subscriberId: string,
  tagId: number,
): Promise<boolean> {
  try {
    const tagRes = await fetch(
      "https://api.manychat.com/fb/subscriber/addTag",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          subscriber_id: subscriberId,
          tag_id: tagId,
        }),
      },
    );

    const tagData = await safeJson(tagRes);

    return tagData?.status === "success";
  } catch (e) {
    console.error("Error adding tag:", e);
    return false;
  }
}
