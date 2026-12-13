// Claiming a follow-up marker (only while it is empty) and giving the claim
// back when nothing was delivered.
import type { Marker, WorkerClient } from "./client-row.ts";

/** The claim time, or null when another run already holds the marker. */
export async function claimMarker(
  supabase: WorkerClient,
  clientId: string,
  marker: Marker,
) {
  const claimedAt = new Date().toISOString();
  const { data, error } = await supabase
    .from("clients")
    .update({ [marker]: claimedAt })
    .eq("id", clientId)
    .is(marker, null)
    .select("id")
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data ? claimedAt : null;
}

/** Empties the marker, only if this run's claim still holds it. */
export async function releaseMarker(
  supabase: WorkerClient,
  clientId: string,
  marker: Marker,
  claimedAt: string,
) {
  await supabase
    .from("clients")
    .update({ [marker]: null })
    .eq("id", clientId)
    .eq(marker, claimedAt);
}
