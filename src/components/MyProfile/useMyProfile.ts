import { useEffect } from "react";
import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** The signed-in user's profile with its campaigner and sales-person rows, kept live. */
export function useMyProfile(userId: string | null | undefined) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["my-profile", userId],
    queryFn: userId ? () => fetchProfile(userId) : skipToken,
  });

  useEffect(() => {
    if (!userId) {
      return;
    }
    // A fresh name per mount: a channel the client still holds cannot take new callbacks.
    const channel = supabase
      .channel(`my-profile-changes:${userId}:${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "profiles",
          filter: `id=eq.${userId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["my-profile", userId] });
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, queryClient]);

  return query;
}

/** Read the profile row with its linked person rows. */
async function fetchProfile(userId: string) {
  const { data, error } = await supabase
    .from("profiles")
    .select(
      `
          *,
          campaigners (*),
          sales_people (*)
        `,
    )
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data;
}
