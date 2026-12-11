/* eslint-disable @typescript-eslint/no-explicit-any */
import { agencyFilter } from "./agencies.ts";

/** An onboarding client as the digest lists it. */
export type OnboardingClient = {
  client_name: string;
  agency_name: string | null;
  onboarding_status: string | null;
  open_tasks: Array<any>;
};

/** The org's onboarding clients with their latest status and open tasks, or the read error. */
export async function loadOnboardingClients(
  supabase: any,
  agencyIds: Array<string>,
): Promise<
  { onboardingClients: Array<OnboardingClient> } | { error: string | undefined }
> {
  const { data: onboardingClientsRaw, error: onboardingClientsError } =
    await supabase
      .from("clients")
      .select("id, name, agency_id, agencies(name)")
      .in("agency_id", agencyFilter(agencyIds))
      .eq("status", "onboarding")
      .order("name");
  if (onboardingClientsError) {
    return { error: onboardingClientsError.message };
  }
  const onboardingClientIds = (onboardingClientsRaw || []).map(
    (client: any) => client.id,
  );
  const [onboardingResult, tasksResult] = onboardingClientIds.length
    ? await Promise.all([
        supabase
          .from("client_onboarding")
          .select("client_id, status, updated_at")
          .in("client_id", onboardingClientIds)
          .order("updated_at", { ascending: false }),
        supabase
          .from("tasks")
          .select("client_id, title, status, due_date, created_at")
          .in("client_id", onboardingClientIds)
          .in("status", ["open", "in_progress"])
          .order("due_date", { ascending: true, nullsFirst: false })
          .order("created_at", { ascending: true }),
      ])
    : [
        { data: [], error: null },
        { data: [], error: null },
      ];
  if (onboardingResult.error || tasksResult.error) {
    return {
      error: onboardingResult.error?.message || tasksResult.error?.message,
    };
  }
  const latestOnboardingByClient = new Map<string, any>();
  for (const onboarding of onboardingResult.data || []) {
    if (!latestOnboardingByClient.has(onboarding.client_id)) {
      latestOnboardingByClient.set(onboarding.client_id, onboarding);
    }
  }
  const openTasksByClient = new Map<string, Array<any>>();
  for (const task of tasksResult.data || []) {
    openTasksByClient.set(task.client_id, [
      ...(openTasksByClient.get(task.client_id) || []),
      task,
    ]);
  }
  const onboardingClients = (onboardingClientsRaw || []).map((client: any) => ({
    client_name: client.name,
    agency_name: (client.agencies as any)?.name || null,
    onboarding_status: latestOnboardingByClient.get(client.id)?.status || null,
    open_tasks: openTasksByClient.get(client.id) || [],
  }));
  return { onboardingClients };
}
