import { aiVisionJSON } from "../_shared/ai.ts";
import type { MediaKeys } from "../_shared/org-keys/media-keys.ts";

// ── Speaker naming from sampled screen frames ─────────────────────────
// The extension uploads a screenshot every ~60s ({ts}_frame_{sec}.jpg). For
// each diarized speaker we pick frames captured while they were talking and
// ask a vision model to read the active-speaker name label (Zoom/Meet
// highlight). Works when participant tiles are visible; during screen-share
// stretches there may be no usable frame — the guest keeps its numeric label.
export async function resolveSpeakerNames(
  supabase: any,
  sysFullPath: string,
  segs: Array<{ start: number; end: number; speaker: string; text: string }>,
  speakerOrder: Map<string, number>,
  overrides: Map<string, string>,
  keys: MediaKeys,
): Promise<void> {
  const pathMatch = sysFullPath.match(/^(.+)\/(\d+)_sys_full\.\w+$/);
  if (!pathMatch) {
    return;
  }
  const [, folder, ts] = pathMatch;

  const { data: files } = await supabase.storage
    .from("recordings")
    .list(folder, { limit: 300, search: `${ts}_frame_` });
  const frames = (files || [])
    .map((f: any) => {
      const fm = String(f.name).match(/_frame_(\d+)\.jpg$/);
      return fm
        ? { path: `${folder}/${f.name}`, sec: parseInt(fm[1], 10) }
        : null;
    })
    .filter(Boolean) as Array<{ path: string; sec: number }>;
  if (frames.length === 0) {
    console.log(
      "🖼️ No sampled frames for this recording — keeping numeric speaker labels",
    );
    return;
  }

  for (const [speaker, n] of speakerOrder.entries()) {
    // Longest utterances first — the speaker highlight is most likely visible.
    const candidates = segs
      .filter((s) => s.speaker === speaker && s.end - s.start >= 3)
      .sort((a, b) => b.end - b.start - (a.end - a.start))
      .slice(0, 8);

    const chosen: Array<{ path: string; sec: number }> = [];
    for (const seg of candidates) {
      const inWindow = frames
        .filter((f) => f.sec >= seg.start - 3 && f.sec <= seg.end + 3)
        .sort(
          (a, b) =>
            Math.abs(a.sec - (seg.start + seg.end) / 2) -
            Math.abs(b.sec - (seg.start + seg.end) / 2),
        );
      const best = inWindow.find((f) => !chosen.some((c) => c.path === f.path));
      if (best) {
        chosen.push(best);
      }
      if (chosen.length >= 3) {
        break;
      }
    }
    if (chosen.length === 0) {
      continue;
    }

    const blobs: Array<Blob> = [];
    for (const frame of chosen) {
      const { data: blob } = await supabase.storage
        .from("recordings")
        .download(frame.path);
      if (blob) {
        blobs.push(blob);
      }
    }
    if (blobs.length === 0) {
      continue;
    }

    const result = await aiVisionJSON(
      `בצילומי המסך האלה מפגישת וידאו (Zoom/Google Meet/Teams), אותו משתתף מדבר בכל התמונות — הוא מסומן כדובר הפעיל (מסגרת צבעונית סביב האריח שלו, או אינדיקציית קול לצד שמו). קרא את תווית השם המוצגת על האריח של הדובר הפעיל. אם לא רואים רשת משתתפים, או שאי אפשר לקבוע בוודאות מי הדובר, החזר null. החזר JSON בלבד: {"name": string | null}`,
      blobs,
      { key: keys.openai },
    );
    const name = typeof result?.name === "string" ? result.name.trim() : "";
    if (name && name.length <= 60) {
      overrides.set(`guest${n}`, name);
      console.log(
        `🖼️ Speaker guest${n} identified as "${name}" (${blobs.length} frames)`,
      );
    }
  }
}
