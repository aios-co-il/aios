/** The font file of overlay text: OVERLAY_FONT, else DejaVu Sans Bold. */
export function FONT() {
  return (
    process.env.OVERLAY_FONT ||
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
  );
}

/** Breaks overlay text into lines of about maxChars at spaces (drawtext does not wrap). */
export function wrapOverlay(text: unknown, maxChars = 22) {
  const lines: Array<string> = [];
  for (const paragraph of String(text ?? "").split(/\r?\n/)) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      if (line && line.length + 1 + word.length > maxChars) {
        lines.push(line);
        line = word;
      } else {
        line = line ? `${line} ${word}` : word;
      }
    }
    if (line) {
      lines.push(line);
    }
  }
  return lines.slice(0, 4).join("\n");
}

/**
 * drawtext filters for the scene title, one per line so every line is centred (drawtext
 * aligns multi-line text to the left, which looks wrong for Hebrew). Each line is read
 * from a file so nothing needs escaping; fribidi in ffmpeg orders the Hebrew.
 */
export function overlayFilters(lineFiles: Array<string>, fontFile = FONT()) {
  const count = lineFiles.length;
  return lineFiles.map((file, index) =>
    [
      `drawtext=textfile='${file}'`,
      `fontfile='${fontFile}'`,
      "fontsize=h/20",
      "fontcolor=white",
      "box=1",
      "boxcolor=black@0.45",
      "boxborderw=18",
      "x=(w-text_w)/2",
      `y=h-h/9-${count - index}*h/20*1.5`,
    ].join(":"),
  );
}
