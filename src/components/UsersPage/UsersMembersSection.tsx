import { Card } from "@/components/ui/card";
import { UsersFilters } from "./UsersFilters";
import { UsersList } from "./UsersList";
import type { UserFilterValues } from "./filterUsers";
import type { UsersListProps } from "./userListTypes";

/** The member filters above the member list, or a loading card while members load. */
export function UsersMembersSection({
  filters,
  onFiltersChange,
  agencies,
  tenantName,
  isLoading,
  listProps,
}: {
  filters: UserFilterValues;
  onFiltersChange: (next: UserFilterValues) => void;
  agencies: Array<{ id: string; name: string }>;
  tenantName: string | undefined;
  isLoading: boolean;
  listProps: UsersListProps;
}) {
  return (
    <>
      <UsersFilters
        values={filters}
        onChange={onFiltersChange}
        agencies={agencies}
        shownCount={listProps.users.length}
        tenantName={tenantName}
      />
      {isLoading ? <UsersLoadingCard /> : <UsersList {...listProps} />}
    </>
  );
}

/** Shown in place of the member list while it loads. */
export function UsersLoadingCard() {
  return <Card className="p-6 text-center">טוען...</Card>;
}
