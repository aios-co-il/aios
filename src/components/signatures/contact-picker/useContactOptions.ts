import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchClientContactOptions } from "./clientContactOptions";
import type { ContactOption, EntityType } from "./contactPickerTypes";
import { filterContactOptions } from "./filterContactOptions";
import { fetchLeadContactOptions } from "./leadContactOptions";

/** The tenant's leads or clients as contacts, loaded while the picker is open, filtered by the search. */
export function useContactOptions(
  tenantId: string | null | undefined,
  entity: EntityType,
  open: boolean,
  search: string,
) {
  const { data: options = [], isLoading } = useQuery({
    queryKey: ["signature-contact-options", tenantId, entity],
    queryFn: async (): Promise<Array<ContactOption>> => {
      if (!tenantId) {
        return [];
      }
      if (entity === "lead") {
        return fetchLeadContactOptions(tenantId);
      }
      return fetchClientContactOptions(tenantId);
    },
    enabled: !!tenantId && open,
  });

  const filtered = useMemo(
    () => filterContactOptions(options, search),
    [options, search],
  );

  return { filtered, isLoading };
}
