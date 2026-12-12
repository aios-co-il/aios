// Callback and handle shapes of Carmen's live voice clients (OpenAI Realtime, ElevenLabs).

export interface RealtimeCallbacks {
  /** Final transcript of what the user said (one turn) */
  onUserTranscript: (text: string) => void;
  /** Streaming delta of Carmen's spoken answer */
  onAssistantDelta: (delta: string) => void;
  /** Full text of Carmen's finished answer */
  onAssistantDone: (text: string) => void;
  /** The model delegated a question to Carmen's full brain; return the answer */
  onToolCall: (question: string) => Promise<string>;
  /** The user corrected how Carmen said a word; save it and return what she reports back */
  onSavePronunciation: (term: string, spoken: string) => Promise<string>;
  onStateChange: (state: "listening" | "speaking") => void;
  onError: (message: string) => void;
  /** Written every frame with Carmen's output level (drives the face) */
  audioLevelRef: React.MutableRefObject<number>;
}

export interface RealtimeHandle {
  stop: () => void;
  /** Mute/unmute the user's mic without breaking the session — Carmen keeps
   * talking and finishing her work; she just stops hearing the room. */
  setMicMuted: (muted: boolean) => void;
  /** Mute only Carmen's speaker output. Transcripts and tool work continue. */
  setOutputMuted: (muted: boolean) => void;
  /** Speak an external-channel callback while Live is still open. */
  speakText: (text: string) => void;
}
