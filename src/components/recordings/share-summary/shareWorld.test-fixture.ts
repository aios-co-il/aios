/** A seeded recording, client, groups and backend answers for the share-summary dialog's characterization test. */

/** A small seeded PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Picks one item of `list`. */
export function pick<T>(r: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(r() * list.length)];
}

export type ShareWorld = {
  recording: {
    id: string;
    meeting_topic: string | null;
    start_time: string | null;
    client_id: string | null;
    summary_md: string | null;
    summary_file_url: string | null;
  };
  client: Record<string, string | null> | null;
  groups: Array<{
    id: string;
    group_name: string;
    group_chat_id: string;
  }> | null;
  gmail: { google_email: string | null } | null;
  short: string | undefined;
  session: { access_token: string } | null;
  link: string | null | "throw";
  waFail: "none" | "text" | "file";
  docxFail: "none" | "open" | "fetch";
  emailStatus: 200 | 400 | 500;
  emailError: string | undefined;
};

/** Everything the fakes saw in one run, in order. */
export const out = { log: [] as Array<string> };

/** The world the fakes answer from. */
export const state = { world: null as unknown as ShareWorld };

/** The seeded world for one run. */
export function seededWorld(r: () => number): ShareWorld {
  const clientId = pick(r, [null, "c-1", "c-1"]);
  return {
    recording: {
      id: "rec-1",
      meeting_topic: pick(r, [null, "פגישת סטטוס", ""]),
      start_time: pick(r, [null, "2026-11-03T10:00:00Z"]),
      client_id: clientId,
      summary_md: pick(r, [
        null,
        "## סיכום\n- **החלטה** אחת\n- משימה",
        "שורה אחת",
      ]),
      summary_file_url: pick(r, [null, "recordings/summaries/a.docx"]),
    },
    client:
      clientId && r() < 0.8
        ? {
            id: clientId,
            name: pick(r, ["לקוח א", null]),
            phone: pick(r, ["0501234567", null]),
            email: pick(r, ["client@x.co", null]),
            whatsapp_group_id: pick(r, ["g-2", null, "g-9"]),
          }
        : null,
    groups: pick(r, [
      null,
      [],
      [{ id: "g-1", group_name: "צוות", group_chat_id: "1@g.us" }],
      [
        { id: "g-1", group_name: "צוות", group_chat_id: "1@g.us" },
        { id: "g-2", group_name: "לקוח", group_chat_id: "2@g.us" },
      ],
    ]),
    gmail: pick(r, [null, { google_email: null }, { google_email: "me@x.co" }]),
    short: pick(r, [undefined, "קצר **מודגש**"]),
    session: r() < 0.06 ? null : { access_token: "tok" },
    link: r() < 0.08 ? "throw" : pick(r, ["https://l.test/s/1", null]),
    waFail: pick(r, ["none", "none", "none", "text", "file"]),
    docxFail: pick(r, ["none", "none", "open", "fetch"]),
    emailStatus: pick(r, [200, 200, 400, 500]),
    emailError: pick(r, [undefined, "quota"]),
  };
}

/** A fake supabase query chain that logs each step and answers from the world. */
export function fakeFrom(table: string) {
  const ops: Array<string> = [`from ${table}`];
  const answer = () => {
    out.log.push(`db ${ops.join(" ")}`);
    const w = state.world;
    return { data: table === "clients" ? w.client : w.groups, error: null };
  };
  const chain = {
    select(c: string) {
      ops.push(`select(${c})`);
      return chain;
    },
    eq(c: string, v: unknown) {
      ops.push(`eq(${c},${String(v)})`);
      return chain;
    },
    order(c: string) {
      ops.push(`order(${c})`);
      return Promise.resolve(answer());
    },
    single() {
      ops.push("single");
      return Promise.resolve(answer());
    },
  };
  return chain;
}

/** The fake network: the summary's Word file and the two mail functions. */
export async function fakeFetch(
  url: string,
  init?: { body?: string; headers?: Record<string, string> },
): Promise<Response> {
  const w = state.world;
  out.log.push(
    `fetch ${url} ${JSON.stringify(init?.headers ?? null)} ${init?.body ?? ""}`,
  );
  if (url.startsWith("https://files.test/")) {
    if (w.docxFail === "fetch") {
      throw new Error("network down");
    }
    return new Response(new Blob(["DOCX"], { type: "application/x-docx" }));
  }
  const body = w.emailError ? { error: w.emailError } : { ok: true };
  return new Response(JSON.stringify(body), { status: w.emailStatus });
}
