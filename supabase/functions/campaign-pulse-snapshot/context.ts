/* eslint-disable @typescript-eslint/no-explicit-any */
import { clientCampaignServices as servicesFromClient } from "../_shared/campaign-pulse.ts";

/** The campaign services (ppc_meta, ppc_google, …) the client has. */
export function clientCampaignServices(client: any): Set<string> {
  return servicesFromClient(client?.services);
}
