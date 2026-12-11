/** Seeded randomness for the fbInsights characterization fixtures. */

/** Deterministic PRNG (mulberry32) so every run sees the same scenarios. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Helpers over one PRNG. */
export function picker(random: () => number) {
  const pick = <T>(list: ReadonlyArray<T>): T =>
    list[Math.floor(random() * list.length)];
  const chance = (p: number) => random() < p;
  const count = () => String(Math.floor(random() * 40) * (chance(0.3) ? 0 : 1));
  return { pick, chance, count };
}
