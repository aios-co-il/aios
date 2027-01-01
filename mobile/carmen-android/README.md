# Carmen Mobile — Android app

A small native Kotlin app: say "היי כרמן" or "היי מיני מי" on the phone ("היי לילו שומעת" talks to the Claude project named "לילו"), hear typing and "אני כבר איתך", then talk live
with Carmen. Phase 1 (AIO-348) is the wake word; phase 2 (AIO-352) connects it to Carmen's brain
through the same Realtime session the web Command Center uses. The app has four screens behind
bottom tabs (`AppTabs.kt`), all in one look (`values/themes.xml`, `values/colors.xml`): **שיחה**, the home, one
conversation with Carmen in the organization's style (the glass orb by default, the Mini Me, or her
approved character, set on the web under Settings → Branding → סגנון כרמן) whose composer types,
dictates (mic) or starts a live conversation (the wave button, shown while nothing is typed), and
which shows a live conversation's transcript when it ends; **משימות**, the user's AIOS tasks in the
app's organization; **הקלטות**, which uploads a recording from the phone (or one shared from another
app, such as a WhatsApp voice note) and shows its transcript; and **הגדרות**, with the dark or light mode (`AppColorMode.kt`, light in the web system's colours; Zumi's app starts light), the wake word listening switch and a link to the system's
Command Center in a web view. Sign-in (email or Google) and settings use the AIOS
look of the web app's `/auth`. Test report and Go/No-Go:
[`docs/wake-word-test-report.md`](docs/wake-word-test-report.md).

## Get the APK

- Every PR and `develop` push that touches this folder or the files the build reads (the workflow's
  `paths`) runs the **Carmen Android** workflow, which uploads the Staging APK as artifact
  `carmen-staging-apk`. On `main` it also uploads the Production APK as `carmen-production-apk`
  and זומי's own app as `zumi-production-apk`.
- Or build locally with JDK 17+ and the Android SDK (platform 35):
  `./gradlew assembleRelease` → `app/build/outputs/apk/release/app-release.apk`.
- Three variants (see `docs/ENVIRONMENTS.md` § Carmen Android app):
  - **Staging** (`./gradlew assembleStagingRelease`, "Carmen Staging"): backend from
    `local.properties` (`carmen.supabaseUrl`, `carmen.supabaseKey`, optional `carmen.webUrl`) or,
    in CI, the repository variables `CARMEN_ANDROID_SUPABASE_URL` / `CARMEN_ANDROID_SUPABASE_KEY`.
    Debug-signed. Its Command Center is the Staging alias, which Vercel protects with a login.
  - **Production** (`./gradlew assembleProductionRelease`, "לילו"): לילו's own app, with her
    icon and sign-in screen; inside, the character the user or the organization picked still shows. Backend from the repo's
    tracked `.env` (`https://api.aios.co.il`), Command Center at `https://aios.co.il`. Needs the release key
    (`carmen.release.*` in `local.properties`, or `CARMEN_RELEASE_*` env vars); without it the build
    fails. CI builds it only from `main`.
  - **Zumi** (`./gradlew assembleZumiRelease`, "זומי"): the Production app under זומי's name, icon
    and picture, from the sign-in screen on and whatever character the organization picked
    (`ASSISTANT_LOOK` in `app/build.gradle.kts`, resources in `app/src/zumi/`). Same backend and
    release key as Production.
- The APK is about 5 MB (64-bit phones, code shrinking on); the offline speech model (~40 MB)
  downloads once, the first time listening starts.

The variants install side by side. Keep one of them listening, or each wakes to its name on the
same microphone. On a phone with a לילו build older than 0.9.46, update or remove it before signing
in to זומי with Google: the older build catches the return address too. Moving from an older build
signed with another key to the Production app needs one uninstall first.

## Install and set up the phone

1. Allow installing from your browser or file manager, open the APK, install.
2. Open **לילו** (or **לילו Staging**) and sign in with your AIOS email and password, or with
   Google. Google returns to the app through `carmen-aios://auth/…` (Zumi: `carmen-aios://auth/zumi-…`; Staging:
   `carmen-aios-staging://`), which must be in the Supabase Auth redirect list (`supabase/config.toml`).
3. The app opens on the chat. Allow microphone and notifications; wake word listening turns on
   the first time; the **השכמה קולית** switch on the chat screen (or **הגדרות**) turns it on or off.
   With it off, a tap on the wave button still opens a call, and the microphone closes when it ends.
4. In **הגדרות**, tap **הגדרות חיסכון בסוללה** and set Carmen to _Unrestricted_, and on Android
   14+ allow full-screen notifications, so the Carmen screen opens over the lock screen.
5. Say "היי כרמן" (or "היי מיני מי") or tap the wave button in the chat: Carmen says "אני כבר איתך", greets once connected, and listens. Tap **סגור**
   to end the conversation, or **זו הפעלת שווא** to record a false activation; 45 seconds of
   silence or saying "סיימנו" also ends it, and its transcript joins the chat. "סיים האזנה" ends it and turns the wake word off. While the phone plays music, "היי לילו שומעת" and "היי זומי שומעת" need no silence around them. In the chat the mic button dictates into
   the input; **הגדרות → פתיחת מרכז הפיקוד** opens the system's Command Center.

Stop listening from the switch or from the notification's **עצור האזנה** action.

A live call goes on when you leave the app or lock the phone: its notification has **השתקה** and **ניתוק**. To also get a floating button (Carmen, mute, hang up) over other apps during a call, tap **הגדרות → כפתור צף בשיחה מעל אפליקציות אחרות** and allow Carmen to display over other apps (`CallBubble.kt`). Tap Carmen to go back to the call; drag her to move it.

On an unlocked phone a live call runs inside the chat, with no screen of its own (`ChatCallMode.kt`): her avatar grows a little with a ring that glows with her speech, the messages stay on screen, and a bar above the composer shows what she hears and says, with mute and hang up for as long as the call runs. Over the lock screen the call keeps its own screen.

## How it works

| Piece                                                              | File                                           |
| ------------------------------------------------------------------ | ---------------------------------------------- |
| Wake phrase rule and grammar ("היי לילו שומעת", "היי זומי שומעת")  | `WakePhrase.kt`                                |
| Double-activation guard (session + cooldown)                       | `ActivationGate.kt`                            |
| Offline recognizer (Vosk, English small model, grammar-restricted) | `WakeWordEngine.kt`                            |
| Microphone foreground service, activation flow                     | `WakeWordService.kt`                           |
| Hebrew Android Text-to-Speech                                      | `CarmenVoice.kt`                               |
| CSV event log for the test report                                  | `EventLog.kt`                                  |
| Resume prompt after a reboot or an app update                      | `BootReceiver.kt`                              |
| AIOS sign-in (Supabase Auth) and active tenant                     | `AiosAccount.kt`, `AccountSection.kt`          |
| Live conversation: Realtime WebSocket, `ask_carmen` tool           | `RealtimeConversation.kt`                      |
| Call audio (echo cancellation)                                     | `ConversationAudio.kt`                         |
| Call routing (audio focus, Bluetooth/LE Audio/car, wired, speaker) | `CallAudioRoute.kt`, `CallDevicePick.kt`       |
| Music paused from the wake to the end of the call                  | `HeldAudioFocus.kt`                            |
| Chat input focus (keyboard closes on send, cursor stays)           | `ChatInputFocus.kt`                            |
| Call screen frame (glow around the screen while a call runs)       | `CallScreenFrame.kt`, `CallFrameGlow.kt`       |
| Carmen's brain (`run-ai-agent` stream)                             | `CarmenBrain.kt`                               |
| Project answers read aloud during a call, "היי לילו" calls         | `ProjectReplies.kt`, `ProjectCall.kt`          |
| Last phone call's recording, attached in WhatsApp or mail          | `ShareCallRecording.kt`, `CallRecordings.kt`   |
| A call's text, read and sent with its recording                    | `CallTranscriptActivity.kt`                    |
| Another app opened by name during a call                           | `OpenApp.kt`                                   |
| A drive in Waze or Google Maps, and the location switch            | `Navigate.kt`, `NavigationLinks.kt`            |
| Tidying screen, opened by the assistant, approved by the user      | `TidyPhone.kt`, `TidyActivity.kt`              |
| Duplicate contacts: found, backed up and linked                    | `ContactDuplicates.kt`, `ContactTidy.kt`       |
| Photos and videos saved twice, moved to the phone's trash          | `FileDuplicates.kt`, `MediaTidy.kt`            |
| Old call recordings, moved to the trash                            | `RecordingTidy.kt`, `MediaTrash.kt`            |
| Documents on the phone, found and opened or shared                 | `PhoneDocuments.kt`, `OpenFile.kt`             |
| A photo or a PDF in Android's print screen                         | `PrintFile.kt`, `PrintActivity.kt`             |
| Documents saved twice, moved to the trash                          | `DocumentTidy.kt`                              |
| Reminders that ring on the phone                                   | `PhoneReminders.kt`, `ReminderReceiver.kt`     |
| Rings after a restart, before the first unlock                     | `LockedRings.kt`, `LockedRingReceiver.kt`      |
| Rings asked for outside the phone, fetched every few minutes       | `RingSync.kt`, `RingSyncReceiver.kt`           |
| Actions asked for outside the app, run after a tap                 | `PhoneRequests.kt`, `PhoneRequestActivity.kt`  |
| Rings before meetings in the phone's calendar                      | `MeetingRings.kt`, `PhoneCalendar.kt`          |
| Phone tools, the same in a live call and in the typed chat         | `PhoneActions.kt`, `TypedPhoneTurn.kt`         |
| Reminder sounds, picked by number or name, in settings or by voice | `ReminderSound.kt`, `res/raw/reminder_*.mp3`   |
| Typing heard while a call checks something, and its switch         | `WaitingSound.kt`, `TypingSound.kt`            |
| "תזכרי …" saved to the shared memory by the app itself             | `SpokenRemember.kt`, `SharedMemory.kt`         |
| "תעבירי לפיתוח" in a project call goes to that project             | `ProjectHandOver.kt`                           |
| Carmen screen state and transcript                                 | `CarmenSession.kt`, `CarmenActivity.kt`        |
| Launcher entry: sign-in or the chat                                | `MainActivity.kt`                              |
| Bottom tabs: chat, tasks, recordings, settings                     | `AppTabs.kt`, `layout/app_tabs.xml`            |
| Chat tab: typing, dictation, live call button, call transcripts    | `ChatActivity.kt`, `LivePermissions.kt`        |
| Conversations of the chat tab, one per Claude project              | `CarmenChat.kt`, `ChatThread.kt`               |
| The user's Claude projects (`carmen_project_routes`)               | `ProjectRoutes.kt`                             |
| Project answers joining the chat, conversations kept on the phone  | `ProjectInbox.kt`, `ChatArchive.kt`            |
| Tasks tab (user's tasks in the app's organization)                 | `TasksActivity.kt`, `TaskList.kt`              |
| Add a task by hand (client, campaigner, due date)                  | `NewTaskDialog.kt`, `NewTaskForm.kt`           |
| Recordings tab: upload, transcription status, transcript           | `RecordingsActivity.kt`, `RecordingUploads.kt` |
| Requests and rows of the recordings tab                            | `RecordingList.kt`, `ProgressBody.kt`          |
| Recording menu: rename, assign to a client or lead, delete         | `RecordingMenu.kt`, `RecordingTargetPicker.kt` |
| Requests of the recording menu                                     | `RecordingTargets.kt`                          |
| A recording shared from another app                                | `ShareRecordingActivity.kt`                    |
| Chat dictation (record, `transcribe-voice`, text into the input)   | `ChatDictation.kt`, `ChatActivity.kt`          |
| Dictated words in the input: replaced as heard, never after a send | `DictatedText.kt`                              |
| Typing mistakes: a fix offered under the input, taken with a tap   | `TypingSuggestion.kt`                          |
| Command Center web view, one sign-in for both                      | `CommandCenterActivity.kt`                     |
| Carmen portrait animation                                          | `CarmenPortrait.kt`                            |
| Password vault: screen and list                                    | `VaultActivity.kt`, `VaultRows.kt`             |
| Add, edit or delete one saved password                             | `VaultEntryDialog.kt`                          |
| Vault import (CSV, xlsx)                                           | `VaultImport.kt`, `VaultSpreadsheet.kt`        |
| Which column of an import is what, and its summary before saving   | `VaultColumns.kt`, `VaultImportSummary.kt`     |
| Vault search and saved entries                                     | `VaultEntries.kt`                              |
| Vault encryption and its file                                      | `VaultFile.kt`, `VaultStore.kt`                |
| One thread with a project from WhatsApp, calls, Claude and the app | `SharedThread.kt`, `ThreadSync.kt`             |
| A text handed to the phone's WhatsApp                              | `WhatsAppShare.kt`                             |
| Settings tab and test log                                          | `SettingsActivity.kt`                          |
| Sign-in screen and Google sign-in callback                         | `SignInActivity.kt`, `AuthCallbackActivity.kt` |

The wake word runs on the phone only (`SpeechModelStore.kt` downloads its model once). Audio goes to OpenAI only during a conversation after the
wake word, using a short-lived key from `carmen-realtime-session`; the OpenAI key never reaches the
phone. Carmen answers with the signed-in user's permissions, enforced by `run-ai-agent`.

The password vault (**הגדרות → פתיחת הכספת**) keeps its passwords on this phone only, outside Android
backups. Its key lives in the Android Keystore and works once for each opening of the phone's lock,
so removing the screen lock makes the saved passwords unreadable. The vault locks 30 seconds after
leaving its screen, and blocks screenshots. Vault code never logs, uploads or puts in an error
message anything read from the vault or an imported file. An import finds its columns by fixed title
rules on the phone, and its sample file is written by `VaultTemplate.kt`.

## Checks

`./gradlew testDebugUnitTest` runs the unit tests for the wake phrase rule, the activation guard,
the brain stream parser and the Realtime response queue.
