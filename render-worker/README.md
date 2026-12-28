# AIOS render worker

Long-running Node service for Video Studio jobs that cannot run in Supabase Edge Functions (ffmpeg). It claims queued `marketing_runs` rows by `kind` with `claim_video_run` (service role only, `FOR UPDATE SKIP LOCKED`), runs up to `CONCURRENCY` (8) of them at once, and writes `output`, `cost_usd`, `credits` and status back. Failed runs are re-queued up to `MAX_ATTEMPTS` (3); each run fails on its own, so one bad clip never stops the others.

Handled kinds:

- `reference_analysis` (phase 3). Input is `{ bucket, path, asset_id }` of an uploaded reference video in `creative-video`, up to 180 s. The worker:
  1. finds shots with ffmpeg scene cuts (cuts under 0.6 s are dropped, and more than 24 shots are merged down);
  2. saves a keyframe per shot to `<path dir>/frames/`;
  3. transcribes word by word with ElevenLabs Scribe, or Whisper when no ElevenLabs key is set;
  4. describes every shot in a single vision call;
  5. writes `output.proposal.frames`: one frame per reference shot with the same durations. The proposal copies pace, rhythm and camera language only, never characters, brands, logos, text or dialogue.

- `clip` (phase 4). Queued by `queue_video_clips` with `{ scene_id, client_id, still_url, still_asset_id, motion_prompt, duration_s, aspect, estimate }`. The worker:
  1. sends the still and the motion prompt (always ending in "No text, no letters, no logos.") to `VIDEO_PROVIDER`;
  2. stores the job id on the run;
  3. polls every 10 s for up to 15 minutes;
  4. saves the MP4 to `creative-video/<tenant>/<client>/<item>/<scene>/clip-v<n>.mp4`;
  5. attaches it with `attach_video_scene_asset`, which sets the scene to `clip_ready`.

  A retried run with a provider job id resumes polling and does not pay again. After the last attempt the scene is set to `failed`.

- `voice` and `music` (phase 5). A storyboard without a talking scene is narrated in one continuous take of the whole script (`attach_video_narration`, with its word timings); a storyboard with a talking scene is narrated scene by scene, and a talking scene's own line is voiced for its lip sync. The voice is ElevenLabs (`eleven_v4`, the tenant's key, else `ELEVENLABS_API_KEY`). Without an ElevenLabs key, or when ElevenLabs refuses before charging (no paid plan, rejected key), the line goes to ElevenLabs through the tenant's OpenRouter brain (`OPENROUTER_TTS_MODEL`), and then to Gemini TTS (the tenant's `google_api_key`, else `GEMINI_API_KEY` or `GOOGLE_API_KEY`; `GEMINI_TTS_VOICE`, a different narrator voice). Before any of them, a Hebrew script without nikud gets full nikud from Dicta Nakdan (`src/jobs/vocalize.ts`); only the TTS engine hears it. The stored script, its captions and the word timings stay without nikud, and a failed or mismatched answer is spoken as written (`audio_meta.nikud` says which). ElevenLabs does not bill the vowel points: the run's cost counts its `character-cost` header, else the sent text's length without nikud (`audio_meta.characters`), and the quote prices a line at its length without nikud (`supabase/functions/_shared/workshop/clip-prices.ts`). Before the nikud step, the tenant's own pronunciations (Carmen's one dictionary, `carmen_pronunciations`, saved from her live voice and the workshop; only one-word terms and spoken forms) replace the words they name in the text the engine hears (`src/jobs/pronunciations.ts`); a pointed pronunciation wins over Dicta, and the take records the ones it used (`audio_meta.pronunciations`, `pronunciations` on the narration). A continuous run with `input.guide_audio` (the user's own recording of the narration, from the workshop board's "הקלטה בקול שלי", in the project's `narration/` folder) is voiced from that recording instead (`src/jobs/guide-take.ts`). A recording longer than the board's 3 minutes (measured by decoding it with ffmpeg, `src/jobs/guide-length.ts`) or with no audio fails before anything is paid. ElevenLabs speech to speech (`ELEVENLABS_STS_MODEL`, default `eleven_multilingual_sts_v2`, background noise removed) keeps its timing, intonation and pronunciation in the run's voice, and ElevenLabs forced alignment times the script in the take for the captions; a failed alignment keeps the take without timings. No pronunciations or nikud are applied, there is no OpenRouter or Gemini fallback (without ElevenLabs the run fails and says why), and the cost is the take's length at the speech-to-speech rate (`audio_meta.seconds`, `audio_meta.cost_usd`; the quote uses `SPEECH_TO_SPEECH_USD_PER_MINUTE` in `clip-prices.ts`). ElevenLabs makes the one music bed. Higgsfield sound is `generate_audio` on the clip, not a separate job. The music job sizes the bed to the film that will be rendered (`src/jobs/music-length.ts`): the scenes fitted to the narration's word timings as the edit cuts them, plus the end card and a 4 s tail. While the narration is still being made it waits up to two minutes; without it the planned length gets 15% headroom. The request never passes what the run's quote (`input.estimate.usd`) pays for, and the run records the cost of the length it asked for. Without an ElevenLabs key it fails at once, before any wait. A bed already paid for keeps its length.

- `lipsync` (talking scenes). A scene with `meta.lipsync = true` is a character speaking its line (`meta.dialogue`, else `voiceover_text`; `meta.speaker` says who). On an engine that speaks (ElevenLabs Veo 3.1, Higgsfield Seedance 2.5) the `clip` job puts the line in the prompt with audio on and marks the clip `meta.lipsync`; `LIPSYNC_NATIVE=0` turns that off. Otherwise `advance_video_production` queues the scene's own voice line and then one `lipsync` run (`queue_video_lipsync`). The worker sends the still (ElevenLabs `creatify-aurora`, HeyGen Avatar IV on OpenRouter, Higgsfield Seedance 2.5 reference-to-video) or the clip (Kling `/v1/videos/lip-sync`, signed with the tenant's Kling pair like the scene engine) with that voice, stores the provider job id before polling, saves `<scene>/lipsync-v<n>.mp4` and attaches it as the scene clip with `meta.lipsync`. The first provider the tenant has a key for is used (`LIPSYNC_PROVIDER` overrides); with none the run fails with a clear message. The film plays a talking clip's own audio, and a storyboard with a talking scene is narrated scene by scene.
- `render` (phase 6). Queued by `queue_video_render`. The worker reads the approved scenes, their current clip and voice, and the newest music bed from the database for the run's tenant; `run.input` only supplies the aspect. It builds one timeline (`src/compose/timeline.ts`) and renders it with Remotion (`workers/creative-video/remotion`, composition `WorkshopFilm`): camera moves, overlapping transitions (crossfade, slide, wipe, zoom), Hebrew captions from the ElevenLabs word timings (Heebo), and a brand end card with logo and CTA. The captions are motion graphics by default (`src/compose/motion-captions.ts`): phrases of two to four words on at most two lines, each word springing in as it is said, the spoken word on an accent highlight and one key word per phrase (a number, the brand, a word of the scene's title, a Latin term or an emphatic word) larger in the accent colour; Latin words and numbers keep their order inside the right-to-left line, and on a 9:16 frame they sit in the lower middle, clear of the Reels UI (top 14%, bottom 22%). `video.caption_style: "karaoke"` keeps the older karaoke lines. A cut between two pictures of the same character in other skins (a trailer's new picture, two different `meta.reference_url` skins, or `meta.skin_switch: true`; `false` turns it off) is a skin switch: a 10-frame flash, scale pop and light sweep on the cut's whoosh (`src/compose/skin-switch.ts`). A mock clip is replaced by its still so the camera move is done in Remotion. A real provider clip (Kling, ElevenLabs, Higgsfield) is placed on the timeline and keeps its own audio when nobody speaks over it. Scenes stretch so speech is never cut. Before mixing, each transition sound's hit is levelled to -14 LUFS and the impact's to -17 LUFS (`src/compose/sound-prep.ts`). In both edits a track shorter than the film, or one whose music dies away before the film's closing fade, is looped from its top with a crossfade at its musical end (`src/compose/music-bed.ts`). An ordinary film's bed keeps its own level: it sits at 0.2 and ducks to 0.06 under speech, and a film whose speech starts in its first frames opens with the bed already down. A film with sound design (`video.sound_design`) gets the trailer mix instead: its bed is levelled to -17 LUFS, comes up to about -21.5 LUFS when nobody speaks and sits 13.5 dB under the measured narration while she speaks; pauses under a second keep it down. Its effects (`src/jobs/sound-effects.ts`) are a set of six gentle transition sounds and one soft impact on the title and the end card: every cut plays a different one (`src/compose/transition-sounds.ts`: all six before any repeats, never the same twice in a row, in an order drawn from the film's id so every render sounds the same; the timeline plans it once for both edits). A later round plays the set shifted a few semitones, its length kept (`src/compose/sound-pitch.ts`, made by `sound-prep.ts` at render time, nothing paid), so no two of a film's first 30 cuts sound the same. Their hit moves with the bed, on its envelope in both edits: about 4 LU over it where it comes up (title, end card, pauses longer than its ramps, about a second), and wherever it stays down, shorter pauses included, 11 LU under the narration and about 2.5 LU over the ducked bed. Over the captions each scene's short title (`overlay_text`, at most five words and 32 characters, not a repeat of its line) shows: as an animated title card right above motion captions, at the top over karaoke lines. A film without narration draws each scene's `overlay_text` as a motion title where the captions would sit: its words enter one after another in the scene's style (`video.title_style` or the scene's `meta.title_style`: float, pop, typewriter, slide, reveal, punch or blur; `src/compose/title-style.ts`), at its size (`title_size`: small, medium, large or huge), and words with a number show in the accent colour. All the film's text is set in `video.font` (Heebo, Rubik, Assistant, Secular One, Suez One or Frank Ruhl Libre, under the SIL Open Font License in the Remotion `public/fonts`), else in the brand's font when it is one of them, else Heebo. The ffmpeg edit (`REMOTION_DISABLE=1`) keeps its plain bottom titles: no motion captions or skin switches there. Output is h264 CRF 18, yuv420p, AAC 192k. A Remotion render still running after `REMOTION_TIMEOUT_MS` (20 minutes) is stopped with its browser, and the run is retried. Set `REMOTION_DISABLE=1` to fall back to the ffmpeg concat. Each render is stored as `render/film-<run id>.mp4`.

### Video providers

Every provider implements `estimate / submit / poll` (`src/providers/`), so changing provider touches only that folder.

- `mock` (default): a free ffmpeg Ken Burns push-in on the still. Use it on Staging to exercise the full flow without spending.
- `kling`: the official Kling image-to-video API. It signs a JWT with the tenant's Kling Access Key and Secret Key (AI keys settings, `kling_access_key` / `kling_secret_key` in the `llm` integration), falling back to `KLING_ACCESS_KEY` and `KLING_SECRET_KEY`, and `KLING_BASE_URL`, `KLING_MODEL` and `KLING_MODE` override the defaults. The request shape follows the published v1 `image2video` API; confirm it with one paid test clip before turning it on. Cost is estimated at about $0.85 (5,100 credits) per 5 s pro clip, and 10 s for scenes longer than 5 s.
- `openrouter`: OpenRouter's video API (`POST /api/v1/videos`, poll, then download `/videos/{id}/content` with the key). The key is the tenant's first OpenRouter brain in Carmen settings, read from Vault with `carmen_brain_secret_get`; there is no env fallback. The model defaults to `google/veo-3.1-fast` (`OPENROUTER_VIDEO_MODEL` overrides it), at about $0.08 per second, with the approved still sent as the first frame. When OpenRouter answers that it no longer serves the model (`404 No endpoints found`), the clip moves before any job is accepted to the next model in `OPENROUTER_VIDEO_FALLBACK_MODELS` (comma separated; default `x-ai/grok-imagine-video,google/veo-3.1-lite`) skipping a model that costs more than the chosen one, and saves the model it ran on with the job (`output.provider_model`), so a resumed run records it too; with none left the clip goes to the free preview like any refusal before submit. Lengths are clamped per model family (Veo 3.1 4/6/8 s, Seedance 2.5 4–30 s). A talking scene goes to `OPENROUTER_TALKING_MODEL` (`google/veo-3.1`) with `generate_audio` and the Hebrew line in the prompt, estimated at `OPENROUTER_TALKING_USD_PER_SECOND` (0.4).

**Fallback before submit.** When the chosen paid engine refuses a clip before any job id is saved (no credits, rejected key), the clip moves to `openrouter` when the tenant has an OpenRouter brain (the key is read from Vault only then) and the chosen engine is not OpenRouter, then to `mock`. An ElevenLabs plan that cannot make video tries Higgsfield first. The clip records `fallback_from`. Once a job id is saved the run only resumes that job.

Needs Node 22.18 or later, which runs the TypeScript sources as they are (it strips the types; `render-worker/tsconfig.json` allows only syntax it can strip, checked by `pnpm typecheck:worker`), and ffmpeg, plus, for the Remotion edit, the `workers/creative-video/remotion` package installed from its lockfile (`npm ci`), a Chrome headless shell (`npx remotion browser ensure`) and Chrome's system libraries; the Dockerfile sets all of this up. `REMOTION_DISABLE=1` needs only Node and ffmpeg.

### Settings

`render-worker/.env.example` lists the keys and models. The rest, all optional:

- Runner: `DRAIN=1` exits once the queue is empty, after `DRAIN_IDLE_MS` without work (preview runners); `STOP_CLAIMING_AFTER_MS` stops claiming clips, lip syncs and reference analyses that long after start; `MAX_ATTEMPTS` (3); `WORKER_TARGET` is an older name for `WORKER_ENV`.
- Remotion: `REMOTION_DIR` (default `workers/creative-video/remotion`), `REMOTION_TIMEOUT_MS`, `REMOTION_DISABLE`.
- Clips and lip sync: `CLIP_POLL_MS`, `CLIP_TIMEOUT_MS`, `LIPSYNC_PROVIDER`, `LIPSYNC_NATIVE=0`, `HIGGSFIELD_TALKING_MODEL`, `HIGGSFIELD_LIPSYNC_MODEL`, `ELEVENLABS_LIPSYNC_MODEL`, and planning prices per second `ELEVENLABS_LIPSYNC_USD_PER_SECOND`, `KLING_LIPSYNC_USD_PER_SECOND`, `HEYGEN_LIPSYNC_USD_PER_SECOND`, `HIGGSFIELD_LIPSYNC_USD_PER_SECOND`.
- Sound: `ELEVENLABS_SFX_MODEL`, `OPENROUTER_TTS_MODEL`, `OPENROUTER_TTS_VOICE`, `OPENROUTER_TTS_USD_PER_CHAR`, `GEMINI_TTS_MODEL`, `GEMINI_TTS_VOICE`, `GEMINI_TTS_USD_PER_M_INPUT`, `GEMINI_TTS_USD_PER_M_OUTPUT`, `NIKUD_DICTA_URL` (`off` turns the nikud step off), `NIKUD_TIMEOUT_MS`.

## One container per environment

Each container serves one Supabase project: `WORKER_ENV`, `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Build it from that environment's branch (`develop` for Staging, `main` for Production) and give it only that environment's fallback keys. The worker refuses to start if suffixed pairs such as `SUPABASE_URL_PRODUCTION` are set, so code that has only run on Staging never claims Production jobs.

`.github/workflows/render-worker.yml` drains **Staging only** every 10 minutes. `.github/workflows/render-worker-preview.yml` drains a PR's own Supabase preview branch on every push, and on demand with "Run workflow" on that branch for jobs queued while testing. Neither calls Production. `VIDEO_PROVIDER` defaults to `mock` on Staging. A run that already names `kling`, `elevenlabs` or `higgsfield` still uses that provider.

## Run on the Droplet

Run from the repo root so the Remotion package is in the image. Repeat with another env file and container name for each environment.

```bash
git clone … && cd aios && git checkout develop
cp render-worker/.env.example render-worker/.env.staging   # Staging URL, key and fallback keys only
docker build -f render-worker/Dockerfile -t aios-render-worker:staging .
docker run -d --name aios-render-worker-staging --restart unless-stopped --env-file render-worker/.env.staging aios-render-worker:staging
docker logs -f aios-render-worker-staging
```

Give the Droplet at least 4 vCPUs.

Kling keys given to a worker in its env file are invisible to the server, which offers Kling only when the tenant has its own Kling keys. When this environment's worker holds them, set `RENDER_WORKER_KLING=1` in that Supabase project's edge function secrets.

## Claude session worker

A second service in this folder (`src/claude-session`, AIO-600). Claude Direct starts a Claude Code cloud session through a routine, and the routine's API starts a new session on every call. This worker sends each follow-up into the session the conversation already has, with the Claude CLI (`claude -p <prompt> --cloud <session id>`), so the session keeps its own memory and working copy.

- The edge function queues a follow-up in `claude_session_messages` and waits for the verdict (`supabase/functions/_shared/agent-channel/claude-session.ts`). The worker claims it with `claim_claude_session_message`, sends it, and marks the row `sent` or `failed`. The session's answer returns through the AIOS callback, as for a first message.
- A follow-up that is not claimed within 8 seconds while no worker is at work, or whose send the worker reports as failed, starts a new session through the routine. While the worker is busy (`claude_session_worker_busy()`: sending now, or a verdict in the last 8 seconds) a follow-up waits its turn for up to 2 minutes, so a burst is delivered whole and in order. A row left queued for 150 seconds is cancelled at the next claim, never sent late.
- A follow-up the worker claimed and gave no verdict on within 20 seconds may or may not have reached the session, so it is not sent again: the send fails with "Claude did not confirm follow-up", and the user resends if no answer arrives. The worker retries a failed verdict write; a claimed row with no verdict after two minutes is failed at the next claim, and a failure the edge function first sees that late counts as unconfirmed too.
- The claim gives out one message per cloud session at a time, oldest first, so a session's follow-ups arrive in order whatever the number of workers.
- The CLI's "Sent to cloud session" line is the proof of delivery, even when the CLI then exits with an error. A claim the worker receives more than a minute late is not sent.
- Only a conversation's ordinary messages continue a session. A one-off prompt (a parliament seat, a meeting summary) gets its own session, and that session never takes the conversation's next message.
- The worker runs on one Claude account and can only reach that account's cloud sessions. It serves the tenants whose Claude Direct routine belongs to that account; another account's session fails and falls back to a new session.

- The worker listens on Supabase Realtime for new `claude_session_messages` rows and claims at once; it also polls every `POLL_MS` in case an event is missed or the socket is down (`src/claude-session/realtime.ts`).
- Carmen's project messages (`via = 'project'`, aios#1624) share this queue; see `docs/agents/carmen.md` § Carmen → the user's Claude projects.

It needs no render-worker keys: only `WORKER_ENV`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and optionally `WORKER_ID` and `POLL_MS` (2000). One container per environment, as above.

```bash
docker build -f render-worker/Dockerfile.claude-session -t aios-claude-session:staging .
# Sign in once; the sign-in is kept in the volume.
docker run -it --rm -v aios-claude-session-staging:/home/node/.claude aios-claude-session:staging claude auth login
docker run -d --name aios-claude-session-staging --restart unless-stopped \
  -v aios-claude-session-staging:/home/node/.claude \
  --env-file render-worker/.env.claude-session.staging aios-claude-session:staging
docker logs -f aios-claude-session-staging
```

The worker must stay signed in with `claude auth login` (a claude.ai sign-in): `claude -p --cloud` refuses a `claude setup-token` token ("Unable to get organization UUID"). That sign-in ends within a window of a few days that renewing does not move, so sign in again before it (`claude auth status --text` shows the window). The worker checks its sign-in at start and hourly (`src/claude-session/auth-check.ts`) and alerts once a day, at 09:00 Israel time, when it is signed out, signed in some other way, or within `CLAUDE_AUTH_WARN_DAYS` (5) of the end. With `CLAUDE_AUTH_NOTIFY_ROUTE_ID` set to a `carmen_project_routes` id, an end that is more than a day away goes to that route's session, the project that renews the sign-in; the owner gets a WhatsApp through `claude_notify_david` only when the sign-in is already broken, ends within a day, or the project could not be told.

Then set the edge function secret `CLAUDE_SESSION_WORKER=1` on that Supabase project. Without it Claude Direct never queues a follow-up. With it and no running worker, every follow-up waits 8 seconds before it starts a new session, so unset it when the container is stopped. `CLAUDE_SESSION_IDLE_HOURS` (24) is how long after its last message a session still takes follow-ups.

## Test

```bash
pnpm --dir .. test:components   # from the repo root; the ffmpeg test needs ffmpeg on PATH and skips otherwise
```

## Safety rules the worker enforces

- Tenant members can insert `marketing_runs`, so `run.input` is never trusted for files. Storage paths must start with the run's tenant id and cannot contain `.` or `..` segments (`src/guard.ts`). The item and scene are re-read for the run's tenant, and the client folder comes from the item.
- Remote stills are fetched only over https from the Supabase project (`SUPABASE_URL` or its custom domain `PUBLIC_API_URL`), `*.supabase.co` or `MEDIA_URL_HOSTS`.
- A link to the project's private `entity-attachments` bucket on `SUPABASE_URL` or `PUBLIC_API_URL` (an uploaded logo, or the user's own picture or video in a scene) is downloaded with the worker's key, and only from the run's tenant folder (`readMedia` in `src/media-source.ts`).
- Paid jobs are charged at most once per run. Clips resume the stored provider job. Voice and music store the audio and record its path before attaching it, and a failure after the provider has charged is final, not retried. The database also allows only one queued or running job per scene (clip, voice) and per project (music, render).
- The tenant's own ElevenLabs, Higgsfield, Kling and Google keys win; the worker's env keys are only a fallback.
