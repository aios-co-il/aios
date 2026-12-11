/* eslint-disable @typescript-eslint/no-explicit-any -- loose fake settings */
import type { Rng } from "./seoReportScenario.test-fixture";

const GSC_SETTINGS = [
  null,
  {
    google_email: "a@b.c",
    available_sites: [
      { siteUrl: "sc-domain:acme.co.il" },
      { siteUrl: "https://beta.com/", permissionLevel: "siteUnverifiedUser" },
      { siteUrl: "https://www.gamma.org/" },
    ],
  },
  { available_sites: "no" },
];
const GA_SETTINGS = [
  null,
  { available_properties: ["p1", { propertyId: "p2", displayName: "Two" }] },
  { properties: [{ id: "p3" }, { property_id: "p4", name: "Four" }] },
  { available_property_ids: [] },
];

/** Random GSC ("g" ids) or GA ("a" ids) connections. */
export function connections({ r, pick, n }: Rng, kind: "gsc" | "ga") {
  const gsc = kind === "gsc";
  return Array.from({ length: n(2) }, (_, i) => ({
    id: `${gsc ? "g" : "a"}${i}`,
    name: pick([null, gsc ? "GSC Conn" : "GA Conn"]),
    _isOwn: r() < 0.5,
    settings: pick<any>(gsc ? GSC_SETTINGS : GA_SETTINGS),
  }));
}
