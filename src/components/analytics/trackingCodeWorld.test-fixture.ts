type Rand = () => number;

/** Seeded random numbers (mulberry32), so each seed builds the same world. */
export function seeded(seed: number): Rand {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The props and the clicks one seed's flow makes. */
export function trackingWorld(seed: number) {
  const rand = seeded(seed * 104729 + 7);
  const clients = Array.from({ length: Math.floor(rand() * 4) }, (_, i) => ({
    id: `client-${i}`,
    name: `לקוח ${i}`,
    website: rand() < 0.5 ? `https://c${i}.example` : null,
  }));
  const configs = clients
    .filter(() => rand() < 0.5)
    .map((client, i) => ({
      id: `cfg-${i}`,
      client_id: client.id,
      tracking_id: `MC-${seed}-${i}`,
      website_domain: rand() < 0.6 ? `c${i}.example` : null,
      is_active: rand() < 0.7,
      settings: {},
      clients: rand() < 0.85 ? { id: client.id, name: client.name } : null,
    }));
  const available = clients.filter(
    (client) => !configs.some((config) => config.client_id === client.id),
  );
  return {
    clients,
    configs,
    isCreating: rand() < 0.2,
    withViewHandler: rand() < 0.8,
    openDialog: rand() < 0.7,
    pickClient: available.length && rand() < 0.7 ? available[0] : null,
    domain: rand() < 0.5 ? `new${seed}.example` : "",
    create: rand() < 0.8,
    copyIndex:
      configs.length && rand() < 0.7 ? Math.floor(rand() * configs.length) : -1,
    copyWorks: rand() < 0.8,
    viewIndex:
      configs.length && rand() < 0.5 ? Math.floor(rand() * configs.length) : -1,
  };
}
