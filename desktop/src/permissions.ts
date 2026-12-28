import { session } from "electron";
import { isAppOrigin, type DesktopEnv } from "./allowed-origins";

/** Microphone and notifications only for the app's own origin; every other request is refused. */
export function restrictPermissions(env: DesktopEnv): void {
  const allowed = new Set(["media", "notifications"]);
  session.defaultSession.setPermissionRequestHandler(
    (webContents, permission, callback) => {
      callback(
        allowed.has(permission) && isAppOrigin(webContents.getURL(), env),
      );
    },
  );
  session.defaultSession.setPermissionCheckHandler(
    (_webContents, permission, requestingOrigin) =>
      allowed.has(permission) && isAppOrigin(requestingOrigin, env),
  );
}
