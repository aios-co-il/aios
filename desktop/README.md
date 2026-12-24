# AIOS desktop (macOS and Windows)

The AIOS web app in a native Electron window: chat and the live voice call run as on the site, with a tray icon, a global shortcut (`Ctrl/Cmd+Shift+Space`) and system notifications. The app is not signed yet, so macOS and Windows show an "unknown developer" warning on first launch. There is no wake word in this phase.

- Production by default; `AIOS_DESKTOP_ENV=staging` opens `https://staging.aios.co.il`.
- Run: `cd desktop && pnpm install && pnpm start`.
- Installers: the **AIOS Desktop** workflow uploads `aios-desktop-mac` (dmg) and `aios-desktop-windows` (exe) as artifacts.
- The window may stay only on the app's origins (`src/allowed-origins.ts`); other links open in the browser. Microphone and notifications are granted to the app's own origin only.
