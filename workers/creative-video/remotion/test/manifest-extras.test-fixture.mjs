// The film-wide parts of a seeded render-job manifest: sound, captions, brand and end card.
function frames(r, total) {
  return r.mostly(
    [0, 1, Math.floor(total / 2), total],
    [total + 1, -1, 2.5],
    25,
  );
}

function envelope(r, total) {
  if (r.chance(3)) {
    return undefined;
  }
  const n = r.mostly([2, 3], [1], 30);
  const list = Array.from({ length: n }, (_, i) => Math.floor((total * i) / n));
  if (r.chance(25)) {
    list.reverse();
  }
  return {
    frames: list,
    volumes: list.map(() => r.mostly([0, 0.2, 1], [1.5], 40)),
  };
}

function loops(r, total) {
  if (r.chance(3)) {
    return r.pick([undefined, null, "loop"]);
  }
  return Array.from({ length: r.next() % 3 }, () => ({
    startFrame: frames(r, total),
    frameCount: r.mostly([1, 10], [0, total + 1], 30),
    fadeInFrames: r.mostly([0, 1], [40], 30),
    fadeOutFrames: r.mostly([0, 1], [2.5], 30),
  }));
}

function captions(r, total) {
  if (r.chance(3)) {
    return r.pick([undefined, "captions"]);
  }
  return Array.from({ length: r.next() % 3 }, () => {
    const start = frames(r, total);
    return {
      startFrame: start,
      endFrame: r.mostly([total], [start], 30),
      words: Array.from({ length: r.mostly([1, 2], [0, 13], 30) }, () => ({
        text: r.pick(["מילה", "word", "w".repeat(50), 9, undefined]),
        startFrame: frames(r, total),
        endFrame: frames(r, total),
        line: r.mostly([undefined, 0, 1], [2], 40),
        key: r.mostly([undefined, true, false], ["true"], 40),
        ltr: r.pick([undefined, true, false]),
      })),
    };
  });
}

function effects(r, total) {
  if (r.chance(2)) {
    return r.mostly([undefined], ["fx"], 10);
  }
  return Array.from({ length: r.next() % 4 }, () => ({
    file: r.mostly(["fx.wav", "m.wav"], ["missing.wav"], 40),
    startFrame: r.mostly([0, 1], [-1], 40),
    frameCount: r.mostly([1, 5], [0, total + 5], 30),
  }));
}

function brand(r) {
  if (r.chance(2)) {
    return undefined;
  }
  return {
    primaryColor: r.pick([undefined, "#fff", "#12ab34", "red", "#12345"]),
    secondaryColor: r.pick([undefined, "#000000", "blue"]),
    logo: r.mostly([undefined, "logo.png"], ["missing.png"], 30),
    fontFamily: r.pick([undefined, "Heebo", "Bad;Font", " x"]),
    ctaText: r.pick([undefined, "", "קנו עכשיו", "c".repeat(130)]),
    ctaLines: r.pick([undefined, [], ["a", "b", "c", "d"], ["l".repeat(130)]]),
    ctaUrl: r.pick([undefined, "https://example.com", ""]),
  };
}

export function extrasOf(r, total, v3) {
  return {
    narration: r.mostly([undefined, "n.wav"], ["missing.wav"], 40),
    music: r.pick([undefined, "m.wav", "m.wav"]),
    musicLoops: v3 ? loops(r, total) : undefined,
    musicEnvelope: v3 ? envelope(r, total) : undefined,
    effects: v3 ? effects(r, total) : undefined,
    effectsEnvelope: v3 ? envelope(r, total) : undefined,
    captions: v3 ? captions(r, total) : undefined,
    captionStyle: r.pick([undefined, "motion", "karaoke", "wild"]),
    font: r.pick([undefined, "heebo", "suez-one", "comic"]),
    endCardStyle: r.pick([undefined, "bold", "split", "fancy"]),
    endCardBackground: r.pick([undefined, "particles", "plain", "lava"]),
    endCardGlass: r.pick([undefined, true, "true"]),
    brand: v3 ? brand(r) : undefined,
  };
}
