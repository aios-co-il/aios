import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { SalesPersonWithAgencies } from "./useTeamCardOptions";
import type { ManagedUser } from "./userListTypes";

/** The one edit dialog open on the Users page, with what it edits. */
export type UserEditDialog =
  | {
      kind: "agencies" | "permissions" | "resetPassword" | "name";
      user: ManagedUser;
    }
  | { kind: "salesPersonAgencies"; salesPerson: SalesPersonWithAgencies }
  | {
      kind: "managedAgencies";
      manager: {
        id: string;
        full_name: string;
        managed_agencies: Array<{ id: string; name: string }>;
      };
    }
  | { kind: "assignTenant"; user: ManagedUser };

/** Which edit dialog is open, and the row actions that open each one. */
export function useUserEditDialogs(
  tenantId: string | null | undefined,
  salesPeopleWithAgencies: Array<SalesPersonWithAgencies> | undefined,
) {
  const [dialog, setDialog] = useState<UserEditDialog | null>(null);

  const { data: userManagedAgencies } = useQuery({
    queryKey: ["user-managed-agencies", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }
      const { data, error } = await supabase.from("user_managed_agencies")
        .select(`
          user_id,
          agency_id,
          agencies (id, name)
        `);

      if (error) {
        throw error;
      }
      return data || [];
    },
    enabled: !!tenantId,
  });

  /** Team managers edit the agencies they manage; everyone else edits team-card agencies. */
  function editAgencies(user: ManagedUser) {
    if (!user.roles.includes("team_manager")) {
      setDialog({ kind: "agencies", user });
      return;
    }
    const managedAgencies = (userManagedAgencies || [])
      .filter((uma) => uma.user_id === user.id)
      .map((uma) => uma.agencies)
      .filter((agency) => agency !== null);
    setDialog({
      kind: "managedAgencies",
      manager: {
        id: user.id,
        full_name: user.full_name || user.email,
        managed_agencies: managedAgencies,
      },
    });
  }

  /** Opens the sales person's agencies when the user has a sales-person card. */
  function editSalesPersonAgencies(user: ManagedUser) {
    const salesPerson = salesPeopleWithAgencies?.find(
      (sp) => sp.id === user.sales_person_id,
    );
    if (salesPerson) {
      setDialog({ kind: "salesPersonAgencies", salesPerson });
    }
  }

  return {
    dialog,
    close: () => setDialog(null),
    actions: {
      editName: (user: ManagedUser) => setDialog({ kind: "name", user }),
      editAgencies,
      editSalesPersonAgencies,
      editPermissions: (user: ManagedUser) =>
        setDialog({ kind: "permissions", user }),
      resetPassword: (user: ManagedUser) =>
        setDialog({ kind: "resetPassword", user }),
      assignTenant: (user: ManagedUser) =>
        setDialog({ kind: "assignTenant", user }),
    },
  };
}
