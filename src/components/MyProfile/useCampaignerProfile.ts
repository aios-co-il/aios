import { useEffect } from "react";
import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchCampaignerAgencies,
  fetchManagedAgencies,
} from "./profileAgencies";
import { mergeAgencies } from "./mergeAgencies";

/** A campaigner's client assignments and agencies, kept live. */
export function useCampaignerProfile(
  userId: string | null | undefined,
  campaignerId: string | null | undefined,
) {
  const { data: assignments } = useQuery({
    queryKey: ["my-assignments", campaignerId],
    queryFn: campaignerId ? () => fetchAssignments(campaignerId) : skipToken,
  });
  const { data: agencies } = useQuery({
    queryKey: ["my-agencies", campaignerId],
    queryFn: campaignerId
      ? () => fetchCampaignerAgencies(campaignerId)
      : skipToken,
  });
  // Team managers also see the agencies they manage.
  const { data: managedAgencies } = useQuery({
    queryKey: ["my-managed-agencies", userId],
    queryFn: userId ? () => fetchManagedAgencies(userId) : skipToken,
  });
  useCampaignerRealtime(campaignerId);

  return {
    assignments,
    agencies: mergeAgencies(agencies ?? [], managedAgencies ?? []),
  };
}

export type ClientAssignment = Awaited<
  ReturnType<typeof fetchAssignments>
>[number];

/** Read the campaigner's client_team rows, newest first, with each client. */
async function fetchAssignments(campaignerId: string) {
  const { data, error } = await supabase
    .from("client_team")
    .select(
      `
          *,
          clients (
            id,
            name,
            status,
            agencies (name)
          )
        `,
    )
    .eq("campaigner_id", campaignerId)
    .order("created_at", { ascending: false });
  if (error) {
    throw error;
  }
  return data;
}

/** Refetch assignments and agencies when their rows change. */
function useCampaignerRealtime(campaignerId: string | null | undefined) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!campaignerId) {
      return;
    }
    const channel = supabase
      .channel("my-campaigner-changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "client_team",
          filter: `campaigner_id=eq.${campaignerId}`,
        },
        () => {
          queryClient.invalidateQueries({
            queryKey: ["my-assignments", campaignerId],
          });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "campaigner_agencies",
          filter: `campaigner_id=eq.${campaignerId}`,
        },
        () => {
          queryClient.invalidateQueries({
            queryKey: ["my-agencies", campaignerId],
          });
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [campaignerId, queryClient]);
}
