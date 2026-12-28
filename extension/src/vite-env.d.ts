// Set by vite.config.ts for the environment being built.
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
  readonly VITE_APP_ORIGIN: string;
  /** An array literal, unlike the strings above. */
  readonly VITE_SUPABASE_ORIGINS: ReadonlyArray<string>;
}

// Chrome exposes these recording APIs conditionally.
interface Window {
  MediaStreamTrackProcessor?: new (options: { track: MediaStreamTrack }) => {
    readable: ReadableStream<VideoFrame>;
  };

  MediaStreamTrackGenerator?: new (options: {
    kind: "video";
  }) => MediaStreamTrack & { writable: WritableStream<VideoFrame> };

  documentPictureInPicture?: {
    requestWindow(options: { width: number; height: number }): Promise<Window>;
  };
}
