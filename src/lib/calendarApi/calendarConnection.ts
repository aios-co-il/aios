import {
  listenForUnifiedConnection,
  openUnifiedCalendarConnection,
} from "@/lib/unifiedCalendarConnection";
import { connectGoogleInPopup } from "../googleConnect";
import {
  invokeCalendarProxy,
  invokeDirectGoogle,
  type CalendarProvider,
  type CalendarProxyOptions,
} from "./calendarTransport";

/** Whether the tenant's calendar is connected, and through which provider. */
export async function checkCalendarConnection(
  options: CalendarProxyOptions,
): Promise<{
  connected: boolean;
  type: "direct" | "unified" | "none";
  connection_id?: string;
  google_email?: string;
}> {
  if (options.provider === "unified") {
    try {
      const data = await invokeCalendarProxy("check_connection", {}, options);
      return {
        connected: true,
        type: "unified",
        connection_id: data?.connection_id,
      };
    } catch {
      return { connected: false, type: "none" };
    }
  }

  // Direct Google – check via google-calendar-auth status
  try {
    const data = await invokeDirectGoogle("google-calendar-auth", {
      action: "status",
    });
    if (data?.connected) {
      return {
        connected: true,
        type: "direct",
        google_email: data.google_email,
      };
    }
    return { connected: false, type: "none" };
  } catch {
    return { connected: false, type: "none" };
  }
}

/** Initiate direct Google OAuth flow – returns { authUrl } */
export async function initDirectGoogleAuth() {
  const data = await invokeDirectGoogle("google-calendar-auth", {
    action: "init",
  });
  return data as { authUrl: string };
}

/** The provider mode saved in this browser, "direct" by default. */
export function getStoredCalendarProvider(): CalendarProvider {
  if (typeof localStorage === "undefined") {
    return "direct";
  }
  return (
    (localStorage.getItem("calendar_provider_mode") as CalendarProvider) ||
    "direct"
  );
}

/** Open Google Calendar OAuth / Unified connect and resolve when it succeeds. */
export function startCalendarOAuth(
  tenantId: string,
  provider: CalendarProvider = getStoredCalendarProvider(),
): Promise<void> {
  return new Promise((resolve, reject) => {
    void (async () => {
      try {
        if (provider === "unified") {
          const stop = listenForUnifiedConnection(() => {
            stop();
            resolve();
          });
          await openUnifiedCalendarConnection({ tenantId });
          return;
        }
        const { authUrl } = await initDirectGoogleAuth();
        await connectGoogleInPopup(authUrl, "google-calendar-auth");
        resolve();
      } catch (error) {
        reject(error);
      }
    })();
  });
}

/** Disconnect direct Google calendar */
export async function disconnectDirectGoogleCalendar() {
  return await invokeDirectGoogle("google-calendar-auth", {
    action: "disconnect",
  });
}
