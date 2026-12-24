import {
  app,
  BrowserWindow,
  globalShortcut,
  Menu,
  nativeImage,
  session,
  shell,
  Tray,
} from "electron";
import path from "node:path";
import {
  APP_URLS,
  isAllowedNavigation,
  isAppOrigin,
  resolveEnv,
} from "./allowed-origins";

const env = resolveEnv(process.env.AIOS_DESKTOP_ENV);
const TOGGLE_SHORTCUT = "CommandOrControl+Shift+Space";

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let quitting = false;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", showWindow);
  app
    .whenReady()
    .then(start)
    .catch((error: unknown) => {
      console.error("[aios-desktop] start failed", error);
      app.quit();
    });
}

/** Starts the window, the permission rules, the tray and the global shortcut. */
function start(): void {
  restrictPermissions();
  mainWindow = createWindow();
  tray = createTray();
  if (!globalShortcut.register(TOGGLE_SHORTCUT, toggleWindow)) {
    console.warn(`[aios-desktop] shortcut ${TOGGLE_SHORTCUT} is taken`);
  }
  app.on("activate", showWindow);
  app.on("before-quit", () => {
    quitting = true;
  });
  app.on("will-quit", () => globalShortcut.unregisterAll());
}

/** Opens the app in a sandboxed window that keeps its sign-in between runs. */
function createWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 420,
    minHeight: 600,
    title: "AIOS",
    backgroundColor: "#0A1526",
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  window.setMenuBarVisibility(false);
  window.webContents.setWindowOpenHandler(({ url }) => {
    openInBrowser(url);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, url) => {
    if (isAllowedNavigation(url, env)) return;
    event.preventDefault();
    openInBrowser(url);
  });
  // Closing hides the window so voice and notifications keep working from the tray.
  window.on("close", (event) => {
    if (quitting) return;
    event.preventDefault();
    window.hide();
  });
  window.loadURL(APP_URLS[env]).catch((error: unknown) => {
    console.error("[aios-desktop] load failed", error);
  });
  return window;
}

/** Microphone and notifications only for the app's own origin; every other request is refused. */
function restrictPermissions(): void {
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

/** Only https links leave for the user's browser; anything else is dropped. */
function openInBrowser(url: string): void {
  if (!url.startsWith("https://")) return;
  shell.openExternal(url).catch((error: unknown) => {
    console.error("[aios-desktop] open link failed", error);
  });
}

/** The tray icon: click shows the window, the menu offers show and quit. */
function createTray(): Tray {
  const icon = nativeImage
    .createFromPath(path.join(__dirname, "..", "build", "icon.png"))
    .resize({ width: 18, height: 18 });
  const created = new Tray(icon);
  created.setToolTip("AIOS");
  created.setContextMenu(
    Menu.buildFromTemplate([
      { label: "פתח את AIOS", click: showWindow },
      { type: "separator" },
      { label: "יציאה", click: () => app.quit() },
    ]),
  );
  created.on("click", showWindow);
  return created;
}

/** Brings the window to the front, recreating it if it was destroyed. */
function showWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) mainWindow = createWindow();
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

/** The global shortcut: hide the window when it is focused, show it otherwise. */
function toggleWindow(): void {
  if (mainWindow?.isVisible() && mainWindow.isFocused()) mainWindow.hide();
  else showWindow();
}
