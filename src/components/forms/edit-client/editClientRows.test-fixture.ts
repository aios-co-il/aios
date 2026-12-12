/* eslint-disable @typescript-eslint/no-explicit-any -- loose fake rows */

/** Picks one item of `list`. */
export function pickOf<T>(r: () => number, list: Array<T>): T {
  return list[Math.floor(r() * list.length)];
}

/** Picks a random subset of `list`. */
export function someOf<T>(r: () => number, list: Array<T>, p = 0.4): Array<T> {
  return list.filter(() => r() < p);
}

/** Seeded database answers. */
export function makeRows(r: () => number): any {
  return {
    tenantUsers: pickOf(r, [[], [{ user_id: "u1" }, { user_id: "u2" }]]),
    tenantUsersError: r() < 0.1,
    profiles: pickOf(r, [
      [],
      [
        { id: "u1", full_name: "אבי", email: "a@x.co" },
        { id: "u2", full_name: "בתיה", email: " " },
        { id: "u3", full_name: "גיל", email: "g@x.co" },
      ],
    ]),
    profilesError: r() < 0.1,
    contacts: pickOf(r, [
      [],
      [
        {
          id: "k1",
          contact_name: "רון",
          phone: "052",
          email: "r@x.co",
          role: "מנכ״ל",
        },
      ],
      [
        { id: "k1", contact_name: "רון", phone: null, email: null, role: null },
        {
          id: "k2",
          contact_name: "שי",
          phone: "053",
          email: "s@x.co",
          role: "",
        },
      ],
    ]),
    contactInsertError: pickOf(r, [null, null, "dup", ""]),
    contactDeleteError: r() < 0.2,
    teamExisting: r() < 0.25,
    teamInsertError: r() < 0.2,
    teamDeleteError: r() < 0.2,
    teamUpdateError: r() < 0.2,
    financialRow: pickOf(r, [
      null,
      { retainer: 5000, monthly_budget: 2000 },
      { retainer: null, monthly_budget: 0 },
    ]),
    financialReadError: pickOf(r, [null, null, "PGRST116", "boom"]),
    expenses: pickOf(r, [
      [],
      [
        {
          id: "e1",
          amount: 120,
          category: "Ads",
          notes: null,
          date: "2026-12-03",
        },
      ],
      [
        {
          id: "e2",
          amount: 850,
          category: "seo",
          notes: null,
          date: "2026-12-01",
        },
        {
          id: "e3",
          amount: null,
          category: null,
          notes: "x",
          date: "2026-12-09",
        },
      ],
    ]),
    updatedRows: pickOf(r, [[{ id: "c" }], [{ id: "c" }], []]),
    clientUpdateError: r() < 0.1,
    financialWriteError: r() < 0.15,
  };
}
