import { useState } from "react";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useUserRole } from "@/hooks/useUserRole";
import { AddTenantDialog } from "@/components/UsersPage/AddTenantDialog";
import { InactiveMembersCard } from "@/components/UsersPage/InactiveMembersCard";
import { InviteUserDialog } from "@/components/UsersPage/InviteUserDialog";
import { RolesGuideCard } from "@/components/UsersPage/RolesGuideCard";
import { UserEditDialogs } from "@/components/UsersPage/UserEditDialogs";
import { SuperAdminTabs } from "@/components/UsersPage/SuperAdminTabs";
import {
  UsersLoadingCard,
  UsersMembersSection,
} from "@/components/UsersPage/UsersMembersSection";
import { UsersPageNotice } from "@/components/UsersPage/UsersPageNotice";
import {
  filterUsers,
  type UserFilterValues,
} from "@/components/UsersPage/filterUsers";
import { useInviteAgencyOptions } from "@/components/UsersPage/useInviteAgencyOptions";
import { useInviteTenantOptions } from "@/components/UsersPage/useInviteTenantOptions";
import { useMemberMutations } from "@/components/UsersPage/useMemberMutations";
import { useOrganizationUsers } from "@/components/UsersPage/useOrganizationUsers";
import { useRoleLabels } from "@/components/UsersPage/useRoleLabels";
import { useStartViewAs } from "@/components/UsersPage/useStartViewAs";
import { useSuperAdminAccess } from "@/components/UsersPage/useSuperAdminAccess";
import { useTeamCardOptions } from "@/components/UsersPage/useTeamCardOptions";
import { useUserEditDialogs } from "@/components/UsersPage/useUserEditDialogs";
import { useUserRoleMutations } from "@/components/UsersPage/useUserRoleMutations";
import { UsersPageHeader } from "@/components/UsersPage/UsersPageHeader";
import { usersPageBlock } from "@/components/UsersPage/usersPageAccess";
import { buildUsersListProps } from "@/components/UsersPage/buildUsersListProps";

/** Members of the current organization, their roles and invitations; super admins also see every organization. */
export default function Users() {
  const { isOwner, isSuperAdmin, userId: currentUserId } = useUserRole();
  const { tenantId, tenant: currentTenant } = useCurrentTenant();
  const roleLabels = useRoleLabels();
  const [filters, setFilters] = useState<UserFilterValues>({
    agencyFilter: "all",
    searchTerm: "",
  });
  const { data: agencies = [] } = useInviteAgencyOptions(tenantId);
  const teamCards = useTeamCardOptions(tenantId);
  const tenantOptions = useInviteTenantOptions(currentUserId, isSuperAdmin);
  const { organizationUsers, isLoading } = useOrganizationUsers(
    tenantId,
    agencies,
  );
  const roleMutations = useUserRoleMutations(tenantId);
  const members = useMemberMutations(
    tenantId || tenantOptions.currentUserTenantId,
  );
  const editDialogs = useUserEditDialogs(
    tenantId,
    teamCards.salesPeopleWithAgencies,
  );
  const superAdminAccess = useSuperAdminAccess(
    tenantId,
    currentUserId,
    isOwner,
  );
  const startViewAs = useStartViewAs();
  const filteredUsers = filterUsers(organizationUsers, filters);
  const tenantName = currentTenant?.name;

  const usersListProps = buildUsersListProps({
    users: filteredUsers,
    roleLabels,
    ...teamCards,
    isOwner,
    isSuperAdmin,
    currentUserId,
    multiTenant: tenantOptions.showMultiTenantInvite,
    roleMutations,
    members,
    editActions: editDialogs.actions,
    startViewAs,
  });

  const membersSection = (
    <UsersMembersSection
      filters={filters}
      onFiltersChange={setFilters}
      agencies={agencies}
      tenantName={tenantName}
      isLoading={isLoading}
      listProps={usersListProps}
    />
  );

  const block = usersPageBlock({ isOwner, isSuperAdmin, ...superAdminAccess });
  if (block) {
    return <UsersPageNotice {...block} />;
  }

  return (
    <div
      className="container mx-auto py-4 md:py-6 px-4 md:px-6 space-y-4 md:space-y-6"
      dir="rtl"
    >
      <UsersPageHeader
        tenantName={tenantName}
        isSuperAdmin={isSuperAdmin}
        superAdminAccess={superAdminAccess}
        actions={
          <>
            {isSuperAdmin && <AddTenantDialog />}
            <InviteUserDialog
              tenantId={tenantId}
              tenantName={tenantName}
              roleLabels={roleLabels}
              agencies={agencies}
              campaigners={teamCards.campaigners || []}
              salesPeople={teamCards.salesPeople || []}
              tenantOptions={tenantOptions.inviteTenantOptions}
              multiTenant={tenantOptions.showMultiTenantInvite}
              currentUserTenantId={tenantOptions.currentUserTenantId}
              onRemoveExisting={(email) => members.deleteUser({ email })}
            />
          </>
        }
      />

      {isSuperAdmin ? (
        <SuperAdminTabs
          members={membersSection}
          tenants={tenantOptions.tenants}
        />
      ) : isLoading ? (
        <UsersLoadingCard />
      ) : (
        membersSection
      )}

      <InactiveMembersCard />
      <RolesGuideCard roleLabels={roleLabels} />
      <UserEditDialogs
        dialog={editDialogs.dialog}
        onClose={editDialogs.close}
        tenantOptions={tenantOptions.inviteTenantOptions}
        roleLabels={roleLabels}
      />
    </div>
  );
}
