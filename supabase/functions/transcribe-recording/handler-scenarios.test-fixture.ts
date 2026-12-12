// Seeded transcribe-recording requests and the world each one meets, for
// handler.characterization.test.ts: pre-segmented mic/sys/mixed parts with or
// without a full system channel (Scribe diarization and frame-based speaker
// names), single files (Scribe, Whisper fallback, MP3/WAV chunking,
// unsplittable and oversized files, text instead of media) and failures.
import type { World } from "./handler-network.test-fixture.ts";
import { audio, seeded, singleFile } from "./handler-media.test-fixture.ts";

export type Scenario = { scribeKey: boolean; request: Request; world: World };

import { MB } from "./handler-media.test-fixture.ts";

/** Whisper refuses a file of exactly this size (handler-network.test-fixture.ts). */
export const WHISPER_REFUSES = 777;

function segmented(rnd: () => number, world: World): Array<string> {
  const ts = 1700000000 + Math.floor(rnd() * 1000);
  const paths: Array<string> = [];
  const parts = (kind: string) => {
    const n = 1 + Math.floor(rnd() * 3);
    for (let i = n; i >= 1; i--) {
      paths.push(`T1/${ts}_${kind}_part${i}.webm`);
    }
  };
  if (rnd() < 0.7) {
    parts("mic");
  }
  if (rnd() < 0.7) {
    parts("sys");
  }
  if (rnd() < 0.3) {
    parts("audio");
  }
  if (rnd() < 0.2) {
    paths.push(`T1/${ts}_odd.webm`);
  }
  if (rnd() < 0.5) {
    paths.push(`T1/${ts}_sys_full.webm`);
    const frames = [];
    for (let sec = 0; sec <= 18; sec += 1 + Math.floor(rnd() * 4)) {
      frames.push(`${ts}_frame_${sec}.jpg`);
    }
    world.frameNames = rnd() < 0.8 ? frames : [];
    for (const name of world.frameNames) {
      world.files.set(
        `T1/${name}`,
        rnd() < 0.9
          ? { bytes: audio(30 + (name.length % 5), 0xff), type: "image/jpeg" }
          : null,
      );
    }
  }
  if (rnd() < 0.1) {
    paths.push("");
  }
  // At most one part fails, so which failure Promise.all reports never
  // depends on timing.
  const real = paths.filter((p) => p && !p.endsWith("_sys_full.webm"));
  const failing = rnd() < 0.15 ? real[Math.floor(rnd() * real.length)] : "";
  const how = rnd();
  // Every other Whisper call succeeds: the one failure is the failing part.
  world.whisperStatus = 200;
  for (const path of paths) {
    if (!path) {
      continue;
    }
    const size = 1000 + Math.floor(rnd() * 5000);
    world.files.set(
      path,
      path !== failing
        ? { bytes: audio(size), type: "audio/webm" }
        : how < 0.3
          ? { bytes: audio(26 * MB), type: "audio/webm" }
          : how < 0.6
            ? { bytes: audio(WHISPER_REFUSES), type: "audio/webm" }
            : null,
    );
  }
  const full = paths.find((p) => p.endsWith("_sys_full.webm"));
  if (full && rnd() < 0.15) {
    world.files.set(full, null);
  }
  return paths;
}

export function scenario(seed: number): Scenario {
  const rnd = seeded(seed);
  for (let i = 0; i < 5; i++) {
    rnd();
  }
  const world: World = {
    files: new Map(),
    recording: null,
    frameNames: [],
    scribeFails: rnd() < 0.2,
    whisperStatus: rnd() < 0.1 ? 429 : 200,
    visionName:
      rnd() < 0.7 ? (rnd() < 0.9 ? " Dana Levi " : "x".repeat(70)) : null,
  };
  const kind = rnd();
  if (kind < 0.05) {
    world.recording = null;
  } else if (kind < 0.5) {
    world.recording = {
      id: "R1",
      tenant_id: "T1",
      audio_file_paths: segmented(rnd, world),
    };
  } else if (kind < 0.92) {
    const file = singleFile(rnd);
    const key = rnd() < 0.5 ? "audio_file_path" : "file_path";
    world.recording = {
      id: "R1",
      tenant_id: "T1",
      [key]: "T1/rec.bin",
      audio_file_paths: rnd() < 0.5 ? [] : null,
    };
    world.files.set("T1/rec.bin", file);
  } else {
    world.recording = {
      id: "R1",
      tenant_id: "T1",
      file_path: null,
      audio_file_path: null,
    };
  }
  const b = rnd();
  const body =
    b < 0.04
      ? "{not json"
      : b < 0.08
        ? "{}"
        : JSON.stringify({ recording_id: "R1" });
  const method = rnd() < 0.03 ? "OPTIONS" : "POST";
  const request = new Request("http://edge.test/transcribe-recording", {
    method,
    headers: {
      "content-type": "application/json",
      authorization: "Bearer service-key",
    },
    body: method === "POST" ? body : null,
  });
  return { scribeKey: rnd() < 0.7, request, world };
}
