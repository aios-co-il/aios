/** Production wiring of the round's ports over the service-role client. */
import {
  type CardDraftWritePorts,
  cardDraftWritePorts,
} from "../_shared/manager-round/card-draft-write.ts";
import { rememberDaily } from "../_shared/carmen/shared-memory.ts";
import { sendStaffAlert } from "../_shared/staff-alert/send.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { tenantAppLink } from "./app-link.ts";
import type { CardDraftsLink } from "./brief/compose.ts";
import type { RememberBrief } from "./brief/send.ts";
import { COLLECTORS } from "./collectors/registry.ts";
import type { CollectorRunDeps } from "./collectors/run.ts";
import type { Collector } from "./collectors/types.ts";
import type { SendStaffMessage } from "./dispatch/send-text.ts";
import {
  createDeliveriesStore,
  type DeliveriesStore,
} from "./dispatch/store.ts";
import { createFindingsStore } from "./findings/store.ts";
import {
  createPeopleDirectory,
  type PeopleDirectory,
} from "./recipients/directory.ts";
import { createRoundStateStore } from "./state/store.ts";

export type RoundDeps = CollectorRunDeps & {
  deliveries: DeliveriesStore;
  directory: PeopleDirectory;
  cardDrafts: CardDraftWritePorts;
  send: SendStaffMessage;
  /** Keeps a sent brief in the person's shared memory (aios#1752). */
  rememberBrief: RememberBrief;
  /** The morning brief's link to the card-drafts page (app-link.ts). */
  cardDraftsLink: CardDraftsLink;
  collectors: ReadonlyArray<Collector>;
  clock: () => Date;
};

/**
 * Staff messages go only through sendStaffAlert: the tenant's primary Manus
 * line via send-manus-wa-message (Staging guard, chat record), never Green API.
 */
export function createRoundDeps(
  db: DbClient,
  env: { supabaseUrl: string; serviceRoleKey: string; appUrl: string | null },
): RoundDeps {
  return {
    db,
    state: createRoundStateStore(db),
    findings: createFindingsStore(db),
    deliveries: createDeliveriesStore(db),
    directory: createPeopleDirectory(db),
    cardDrafts: cardDraftWritePorts(db),
    send: ({ tenantId, phone, message }) =>
      sendStaffAlert({
        supabase: db,
        supabaseUrl: env.supabaseUrl,
        serviceRoleKey: env.serviceRoleKey,
        tenantId,
        phone,
        message,
      }),
    rememberBrief: (tenantId, userId, text) =>
      rememberDaily(db, {
        tenantId,
        userId,
        kind: "morningBrief",
        content: text,
      }),
    cardDraftsLink: (tenantId) =>
      tenantAppLink(db, tenantId, env.appUrl, "card-drafts"),
    collectors: COLLECTORS,
    clock: () => new Date(),
  };
}
