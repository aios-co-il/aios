// The clients a run looks at: one by id, or the cron sweep's clients with a
// follow-up date that has come and a marker still empty (all tenants).
import {
  CLIENT_COLUMNS,
  type ClientRow,
  type WorkerClient,
} from "./client-row.ts";

/** The client with this id, or null. */
export async function fetchClient(supabase: WorkerClient, clientId: string) {
  const { data, error } = await supabase
    .from("clients")
    .select(CLIENT_COLUMNS)
    .eq("id", clientId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data as ClientRow | null;
}

/** Active or onboarding clients due a follow-up, each once. */
export async function dueClients(
  supabase: WorkerClient,
): Promise<Array<ClientRow>> {
  const today = new Date().toISOString().slice(0, 10);
  const [campaignerPending, managerPending] = await Promise.all([
    // tenant-scope: the cron sweep serves every tenant; each row keeps its tenant_id.
    supabase
      .from("clients")
      .select(CLIENT_COLUMNS)
      .not("follow_up_date", "is", null)
      .lte("follow_up_date", today)
      .in("status", ["active", "onboarding"])
      .is("follow_up_campaigner_notified_at", null)
      .limit(25),
    // tenant-scope: the cron sweep serves every tenant; each row keeps its tenant_id.
    supabase
      .from("clients")
      .select(CLIENT_COLUMNS)
      .not("follow_up_date", "is", null)
      .lte("follow_up_date", today)
      .in("status", ["active", "onboarding"])
      .is("follow_up_manager_notified_at", null)
      .limit(25),
  ]);
  const queryErrors = [campaignerPending.error, managerPending.error].filter(
    Boolean,
  );
  if (queryErrors.length) {
    throw queryErrors[0];
  }

  const unique = new Map<string, ClientRow>();
  for (const client of [
    ...(campaignerPending.data || []),
    ...(managerPending.data || []),
  ] as Array<ClientRow>) {
    unique.set(client.id, client);
  }
  return [...unique.values()];
}
