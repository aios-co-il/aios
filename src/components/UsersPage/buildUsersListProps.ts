import type { UserRole } from "@/hooks/useUserRole";
import type { OrganizationUser } from "./useOrganizationUsers";
import type { SalesPersonWithAgencies } from "./useTeamCardOptions";
import type { useMemberMutations } from "./useMemberMutations";
import type { useUserEditDialogs } from "./useUserEditDialogs";
import type { useUserRoleMutations } from "./useUserRoleMutations";
import type { ManagedUser, TeamOption, UsersListProps } from "./userListTypes";

/** What the member list's rows read and the page hooks they act through. */
interface UsersListSources {
  users: Array<OrganizationUser>;
  roleLabels: Record<UserRole, string>;
  campaigners: Array<TeamOption> | undefined;
  salesPeople: Array<TeamOption> | undefined;
  salesPeopleWithAgencies: Array<SalesPersonWithAgencies> | undefined;
  isOwner: boolean;
  isSuperAdmin: boolean;
  currentUserId: string | null | undefined;
  multiTenant: boolean;
  roleMutations: ReturnType<typeof useUserRoleMutations>;
  members: ReturnType<typeof useMemberMutations>;
  editActions: ReturnType<typeof useUserEditDialogs>["actions"];
  startViewAs: (user: ManagedUser) => void;
}

/** Wires each row action of the member list to the page's mutations and dialogs. */
export function buildUsersListProps(sources: UsersListSources): UsersListProps {
  const { roleMutations, members, editActions } = sources;
  const { assignTenant, ...dialogActions } = editActions;

  return {
    users: sources.users,
    roleLabels: sources.roleLabels,
    campaigners: sources.campaigners || [],
    salesPeople: sources.salesPeople || [],
    salesPersonAgencyNames: (user) =>
      (sources.salesPeopleWithAgencies || [])
        .find((sp) => sp.id === user.sales_person_id)
        ?.agencies.map((agency) => agency.name)
        .join(", ") || "",
    canViewAs: (user) =>
      sources.isSuperAdmin || (sources.isOwner && !!user.sales_person_id),
    currentUserId: sources.currentUserId,
    resendPending: members.resendPending,
    deletePending: members.deletePending,
    actions: {
      addRole: (user, role) => roleMutations.addRole({ userId: user.id, role }),
      removeRole: (user, role) =>
        roleMutations.removeRole({ userId: user.id, role }),
      setCampaigner: (user, campaignerId) =>
        roleMutations.setCampaigner({ userId: user.id, campaignerId }),
      setSalesPerson: (user, salesPersonId) =>
        roleMutations.setSalesPerson({ userId: user.id, salesPersonId }),
      ...dialogActions,
      viewAs: sources.startViewAs,
      resendInvite: (user) => members.resendInvite({ email: user.email }),
      deleteUser: (user) => members.deleteUser({ userId: user.id }),
      ...(sources.multiTenant && { assignTenant }),
    },
  };
}
