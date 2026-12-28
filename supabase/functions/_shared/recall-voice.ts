// Live voice for a Recall bot: a turn-based speaker (transcript stream + the clip that unlocks
// output_audio) or a live page (Output Media) that holds the conversation itself.

/** A 0.2 s silent MP3. Recall's output_audio endpoint only works on a bot created with an automatic clip. */
const SILENT_MP3_B64 =
  "SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//OEwAAAAAAAAAAAAEluZm8AAAAPAAAACwAAAtAAVVVVVVVVVVVVZmZmZmZmZmZmd3d3d3d3d3d3iIiIiIiIiIiImZmZmZmZmZmZqqqqqqqqqqqqu7u7u7u7u7u7zMzMzMzMzMzM3d3d3d3d3d3d7u7u7u7u7u7u////////////AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQDwAAAAAAAAALQiLXPyQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//MkxAAAAANIAAAAAExBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBV//MkxCMAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBV//MkxEYAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBV//MkxGkAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBV//MkxIwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//MkxK8AAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//MkxNIAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//MkxNwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//MkxNwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//MkxNwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//MkxNwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV";

/** How a speaking bot is wired: Recall streams text to us, or the bot opens our live page. */
export type VoiceBotConfig =
  | { webhookUrl: string; liveUrl?: undefined }
  | { liveUrl: string; webhookUrl?: undefined };

/** Adds the voice wiring to a create-bot body. */
export function applyVoiceConfig(
  body: Record<string, unknown>,
  voice: VoiceBotConfig,
): void {
  if (voice.liveUrl) {
    // The page is the whole agent: it hears the meeting and speaks into it. Recall's docs
    // (25.12) confirm camera takes a webpage source and variant {"zoom": "web_4_core"}; the
    // google_meet and microsoft_teams variant keys are not documented, so only Zoom gets one.
    body.output_media = {
      camera: { kind: "webpage", config: { url: voice.liveUrl } },
    };
    body.variant = { zoom: "web_4_core" };
    return;
  }
  const config = body.recording_config as Record<string, unknown>;
  config.realtime_endpoints = [
    { type: "webhook", url: voice.webhookUrl, events: ["transcript.data"] },
  ];
  body.automatic_audio_output = {
    in_call_recording: { data: { kind: "mp3", b64_data: SILENT_MP3_B64 } },
  };
}
