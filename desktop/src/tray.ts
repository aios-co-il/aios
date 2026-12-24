import { app, Menu, nativeImage, Tray } from "electron";
import path from "node:path";

// Held so the tray icon is not garbage collected.
let tray: Tray | null = null;

/** The tray icon: click shows the window, the menu offers show and quit. */
export function createTray(showWindow: () => void): void {
  const icon = nativeImage
    .createFromPath(path.join(__dirname, "..", "build", "icon.png"))
    .resize({ width: 18, height: 18 });
  tray = new Tray(icon);
  tray.setToolTip("AIOS");
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "פתח את AIOS", click: showWindow },
      { type: "separator" },
      { label: "יציאה", click: () => app.quit() },
    ]),
  );
  tray.on("click", showWindow);
}
