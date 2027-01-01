import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useDefaultAgencyId } from "@/hooks/useDefaultAgencyId";
import { supabase } from "@/integrations/supabase/client";

/**
 * The agencies a file's agency names resolve to, and the one for rows of a
 * file without an agency column: the organization's default until the user
 * picks another.
 */
export function useImportAgencies(
  tenantId: string | null | undefined,
  open: boolean,
) {
  const [pickedAgencyId, setDefaultAgencyId] = useState("");
  const orgDefaultAgencyId = useDefaultAgencyId(tenantId);
  const { data: agencies } = useQuery({
    queryKey: ["agencies-for-import"],
    queryFn: async () => {
      // tenant-scope: RLS limits the list to the agencies the user may see, shared ones included.
      const { data, error } = await supabase
        .from("agencies")
        .select("id, name");
      if (error) {
        throw error;
      }
      return data;
    },
    enabled: open,
  });
  return {
    agencies,
    defaultAgencyId: pickedAgencyId || orgDefaultAgencyId || "",
    setDefaultAgencyId,
  };
}
