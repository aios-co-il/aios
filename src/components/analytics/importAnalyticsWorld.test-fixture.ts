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

/** One item of the list, chosen by the seed. */
function pick<T>(rand: Rand, items: ReadonlyArray<T>): T {
  return items[Math.floor(rand() * items.length)];
}

const DATE_KEYS = ["Date", "תאריך", "day", "Day Index", "When"];
const SESSION_KEYS = ["Sessions", "ביקורים", null];
const USER_KEYS = ["Users", "משתמשים", null];
const VIEW_KEYS = ["Pageviews", "צפיות", null];
const BOUNCE_KEYS = ["Bounce Rate", "נטישה", null];
const DURATION_KEYS = ["Avg. Session Duration", "זמן", null];
const DATES = [
  "2026-06-07",
  "07/06/2026",
  "07/06/26",
  "2026-02-31",
  "not a date",
  "",
  "1/2/2026",
];
const COUNTS = ["0", "1", "2", "3", "x", "", "2.7"];
const BOUNCES = ["45.5", "0", "100", "x", "", "33%"];
const DURATIONS = ["02:30", "2m 30s", "45s", "3m", "", "abc", "1:05:09"];

/** The CSV rows (as Papa hands them over) for one seed. */
function csvRows(rand: Rand) {
  const keys = {
    date: pick(rand, DATE_KEYS),
    sessions: pick(rand, SESSION_KEYS),
    users: pick(rand, USER_KEYS),
    views: pick(rand, VIEW_KEYS),
    bounce: pick(rand, BOUNCE_KEYS),
    duration: pick(rand, DURATION_KEYS),
  };
  const count = Math.floor(rand() * (rand() < 0.15 ? 14 : 5));
  return Array.from({ length: count }, () => {
    const row: Record<string, string> = {};
    row[keys.date] = pick(rand, DATES);
    if (keys.sessions) {
      row[keys.sessions] = pick(rand, COUNTS);
    }
    if (keys.users) {
      row[keys.users] = pick(rand, COUNTS);
    }
    if (keys.views) {
      row[keys.views] = pick(rand, [...COUNTS, "9"]);
    }
    if (keys.bounce) {
      row[keys.bounce] = pick(rand, BOUNCES);
    }
    if (keys.duration) {
      row[keys.duration] = pick(rand, DURATIONS);
    }
    return row;
  });
}

/** Everything one seed's import flow sees: rows, database and choices. */
export function importWorld(seed: number) {
  const rand = seeded(seed * 7919 + 13);
  const clients = Array.from({ length: Math.floor(rand() * 3) }, (_, i) => ({
    id: `client-${i}`,
    name: `לקוח ${i}`,
  }));
  const configs: Array<{
    id: string;
    client_id: string;
    website_domain: string | null;
  }> = clients
    .filter(() => rand() < 0.5)
    .map((client, i) => ({
      id: `cfg-${i}`,
      client_id: client.id,
      website_domain: "site.example",
    }));
  if (rand() < 0.4) {
    configs.push({ id: "cfg-none", client_id: "", website_domain: null });
  }
  return {
    tenantId: rand() < 0.1 ? null : `tenant-${seed % 3}`,
    rows: csvRows(rand),
    parseFails: rand() < 0.08,
    clients,
    configs,
    configInsertFails: rand() < 0.2,
    sessionFailEvery: pick(rand, [0, 0, 2, 3]),
    clientChoice: clients.length && rand() < 0.6 ? pick(rand, clients) : null,
    clickImport: rand() < 0.85,
    reopen: rand() < 0.3,
    randomSeed: Math.floor(rand() * 1e6),
  };
}

export type ImportWorld = ReturnType<typeof importWorld>;
