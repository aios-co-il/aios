// Green API calls green-api-webhook makes with the receiving line's token.
// Each returns null (or empty fields) on any failure: the webhook stores the
// message without the detail rather than fail.

import { fetchGreenApi } from "../../_shared/green-api/fetch.ts";
import type { GreenMessageData } from "./payload.ts";

/**
 * How long one Green API call may take, body included. The message is stored
 * only after these calls, so a stalled one must not hold it.
 */
const GREEN_API_TIMEOUT_MS = 5_000;

export type GreenGroupData = { name: string | null; inviteLink: string | null };

/** POSTs `body` to one Green API method of the line. */
function callGreenApi(
  instanceId: string | number,
  apiToken: string,
  method: string,
  body: Record<string, string>,
): Promise<Response> {
  return fetchGreenApi(
    `https://api.green-api.com/waInstance${instanceId}/${method}/${apiToken}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(GREEN_API_TIMEOUT_MS),
    },
  );
}

/** The chat's WhatsApp avatar URL (getAvatar works for contacts and groups). */
export async function fetchWhatsAppAvatar(
  instanceId: string | number,
  apiToken: string,
  chatId: string,
): Promise<string | null> {
  try {
    const response = await callGreenApi(instanceId, apiToken, "getAvatar", {
      chatId,
    });

    if (response.ok) {
      const data = await response.json();
      const avatarUrl = data.urlAvatar || data.avatar || null;
      return avatarUrl;
    } else {
      console.error("❌ Failed to fetch avatar:", response.status);
      return null;
    }
  } catch (e) {
    console.error("❌ Error fetching avatar:", e);
    return null;
  }
}

/** The contact's WhatsApp name (getContactInfo). */
export async function fetchContactName(
  instanceId: string | number,
  apiToken: string,
  chatId: string,
): Promise<string | null> {
  try {
    const response = await callGreenApi(
      instanceId,
      apiToken,
      "getContactInfo",
      { chatId },
    );

    if (response.ok) {
      const data = await response.json();
      const contactName = data.name || data.pushname || null;
      return contactName;
    }
    return null;
  } catch (e) {
    console.error("❌ Error fetching contact name:", e);
    return null;
  }
}

/** A message's content by id (getMessage), for messages typed on the phone. */
export async function fetchMessageContent(
  instanceId: string | number,
  apiToken: string,
  chatId: string,
  idMessage: string,
): Promise<GreenMessageData | null> {
  try {
    const response = await callGreenApi(instanceId, apiToken, "getMessage", {
      chatId,
      idMessage,
    });

    if (response.ok) {
      const data = await response.json();
      return data;
    } else {
      console.error(
        "❌ Failed to fetch message content:",
        response.status,
        await response.text(),
      );
      return null;
    }
  } catch (e) {
    console.error("❌ Error fetching message content:", e);
    return null;
  }
}

/** The group's real name and invite link (getGroupData). */
export async function fetchGroupData(
  instanceId: string | number | undefined,
  apiToken: string | null,
  groupChatId: string,
): Promise<GreenGroupData> {
  try {
    if (!instanceId || !apiToken) {
      return { name: null, inviteLink: null };
    }

    const response = await callGreenApi(instanceId, apiToken, "getGroupData", {
      groupId: groupChatId,
    });

    if (response.ok) {
      const groupData = await response.json();
      return {
        name: groupData.subject || null,
        inviteLink: groupData.groupInviteLink || null,
      };
    } else {
      console.error(
        "❌ Failed to fetch group data:",
        response.status,
        await response.text(),
      );
      return { name: null, inviteLink: null };
    }
  } catch (e) {
    console.error("❌ Error fetching group data:", e);
    return { name: null, inviteLink: null };
  }
}

/** The group's invite link from the dedicated getGroupInviteLink method. */
export async function fetchGroupInviteLink(
  instanceId: string | number,
  apiToken: string,
  groupChatId: string,
): Promise<string | null> {
  try {
    const inviteResponse = await callGreenApi(
      instanceId,
      apiToken,
      "getGroupInviteLink",
      { groupId: groupChatId },
    );
    if (inviteResponse.ok) {
      const inviteData = await inviteResponse.json();
      return inviteData.inviteLink || null;
    }
  } catch (e) {
    console.error("⚠️ Could not fetch group invite link:", e);
  }
  return null;
}
