/* eslint-disable @typescript-eslint/no-explicit-any -- loose fake rows */
import { makeRows, pickOf, someOf } from "./editClientRows.test-fixture";
import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";

/** A seeded client as the clients list passes it in. */
function makeClient(r: () => number): any {
  return {
    id: "client-" + Math.floor(r() * 3),
    name: pickOf(r, ["לקוח א", "Acme", ""]),
    contact_name: pickOf(r, [null, "דנה", ""]),
    agency_id: pickOf(r, ["ag-1", "ag-2", null]),
    phone: pickOf(r, [null, "0501234567"]),
    email: pickOf(r, [null, "c@x.co", ""]),
    folder_link: pickOf(r, [null, "https://drive.google.com/a"]),
    website: pickOf(r, [null, "https://site.co"]),
    notes: pickOf(r, [null, "הערה"]),
    status: pickOf(r, [undefined, "active", "paused", "onboarding", "ended"]),
    mood_status: pickOf(r, [undefined, "wavering", "churn_risk"]),
    is_seo_client: r() < 0.3,
    tier: pickOf(r, [null, "A", "C"]),
    services: pickOf(r, [undefined, [], ["seo"], ["ppc_meta", "social"]]),
    meta_ads_account_id: pickOf(r, [null, "act_1"]),
    google_ads_account_id: pickOf(r, [null, "123-456"]),
    retainer: pickOf(r, [null, 3000]),
    monthly_budget: pickOf(r, [null, 1500]),
    tenant_id: pickOf(r, [undefined, "t-1", "t-other"]),
  };
}

/** Seeded hook answers and what the flow does. */
function makeEnv(r: () => number): any {
  return {
    tenantId: pickOf(r, ["t-1", "t-1", null]),
    labels: r() < 0.3,
    canView: r() < 0.6,
    canEdit: r() < 0.5,
    agencies: pickOf(r, [
      undefined,
      [
        { id: "ag-1", name: "סוכנות 1" },
        { id: "ag-2", name: "סוכנות 2" },
      ],
    ]),
    campaigners: pickOf(r, [
      undefined,
      [],
      [
        {
          id: "a1",
          campaigner_id: "c1",
          campaigner_payment: 400,
          campaigners: { full_name: "מור" },
        },
        {
          id: "a2",
          campaigner_id: "c2",
          campaigner_payment: null,
          campaigners: null,
        },
      ],
    ]),
    adLinks: pickOf(r, [
      { loaded: false, links: null },
      { loaded: true, links: null },
      {
        loaded: true,
        links: {
          google_ads_url: "https://ads.google.com/x",
          meta_ads_url: null,
        },
      },
    ]),
    folderLinks: pickOf(r, [
      [],
      [{ url: "https://drive.google.com/f", label: "f" }],
    ]),
    attachments: pickOf(r, [[], [{ name: "a.pdf", url: "https://x/a.pdf" }]]),
    filesCount: pickOf(r, [0, 2]),
    month: pickOf(r, [undefined, "2026-11"]),
    duplicate: r() < 0.3,
    calendarLoading: r() < 0.2,
    busy: someOf(r, ["09:00", "10:00", "10:30"]),
    scheduling: r() < 0.1,
  };
}

/** Seeded user actions on the details tab. */
function makeActions(r: () => number): any {
  return {
    edits: someOf(r, [
      ["name", pickOf(r, ["", "שם חדש"])],
      ["contact_name", "יוסי"],
      ["phone", "0549999999"],
      ["email", pickOf(r, ["bad", "ok@x.co", ""])],
      ["website", pickOf(r, ["nope", "https://new.co", ""])],
      ["notes", "חדש"],
      ["folder_link", pickOf(r, ["x", "https://d.co/f"])],
      ["retainer", pickOf(r, ["", "7000"])],
      ["monthly_budget", "2500"],
      [
        "meta_ads_url",
        pickOf(r, ["", "http://bad", "https://business.facebook.com/a"]),
      ],
      ["google_ads_url", pickOf(r, ["https://ads.google.com/y", "x"])],
      ["meta_ads_account_id", "act_9"],
    ]),
    picks: someOf(r, [0, 1, 2, 3]).map((c) => [c, Math.floor(r() * 4)]),
    services: someOf(r, [0, 1, 2, 3, 4, 5, 6], 0.25),
    toggleSeo: r() < 0.3,
    contact: pickOf(r, [null, "add", "add-empty", "cancel", "delete"]),
    campaigner: pickOf(r, [null, "remove", "pay", "pay-same", "assign"]),
    submit: pickOf(r, ["save", "save", "cancel", null]),
    meeting: r() < 0.5,
    meetingDay: Math.floor(r() * 5),
    startPick: Math.floor(r() * 6),
    endPick: pickOf(r, [null, 0, 2]),
    invite: someOf(r, [0, 1, 2, 3], 0.5),
    tabs: someOf(r, ["files", "updates", "connections", "auto-send"], 0.3),
  };
}

/** One seeded case: the props, the hooks' answers, the rows and the flow. */
export function makeEditClientCase(seed: number): any {
  const r = prng(seed * 7919 + 13);
  return {
    client: makeClient(r),
    ...makeRows(r),
    ...makeEnv(r),
    act: makeActions(r),
  };
}
