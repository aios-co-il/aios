/* eslint-disable @typescript-eslint/no-explicit-any */
import { clientCampaignServices as servicesFromClient } from "../_shared/campaign-pulse.ts";

/** The campaign services (ppc_meta, ppc_google, …) the client has. */
export function clientCampaignServices(client: any): Set<string> {
  return servicesFromClient(client?.services);
}

/** Rounds to `digits` decimals; null stays null. */
export function round(value: number | null, digits = 2) {
  return value === null
    ? null
    : Math.round(value * 10 ** digits) / 10 ** digits;
}

/** The Israel calendar day of `value`, as YYYY-MM-DD. */
export function jerusalemYmd(value = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jerusalem",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(value);
}
