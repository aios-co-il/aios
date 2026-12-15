import type { UserRole } from "@/hooks/useUserRole";
import EditManagedAgenciesDialog from "@/components/forms/EditManagedAgenciesDialog";
import EditSalesPersonAgenciesDialog from "@/components/forms/EditSalesPersonAgenciesDialog";
import { EditUserAgenciesDialog } from "@/components/forms/EditUserAgenciesDialog";
import { EditUserNameDialog } from "@/components/forms/EditUserNameDialog";
import { EditUserPermissionsDialog } from "@/components/forms/EditUserPermissionsDialog";
import { ResetPasswordDialog } from "@/components/forms/ResetPasswordDialog";
import { AssignTenantDialog } from "./AssignTenantDialog/AssignTenantDialog";
import type { TenantOption } from "./useInviteTenantOptions";
import type { UserEditDialog } from "./useUserEditDialogs";

/** Renders the open edit dialog; closing it clears the selection. */
export function UserEditDialogs({
  dialog,
  onClose,
  tenantOptions,
  roleLabels,
}: {
  dialog: UserEditDialog | null;
  onClose: () => void;
  tenantOptions: Array<TenantOption>;
  roleLabels: Record<UserRole, string>;
}) {
  /** Dialogs report closing through onOpenChange(false). */
  function closeOnHide(open: boolean) {
    if (!open) {
      onClose();
    }
  }

  return (
    <>
      {dialog?.kind === "agencies" && (
        <EditUserAgenciesDialog
          open
          onOpenChange={closeOnHide}
          userId={dialog.user.id}
          userEmail={dialog.user.email}
        />
      )}

      {dialog?.kind === "permissions" && (
        <EditUserPermissionsDialog
          open
          onOpenChange={closeOnHide}
          userId={dialog.user.id}
          userEmail={dialog.user.email}
        />
      )}

      <AssignTenantDialog
        user={dialog?.kind === "assignTenant" ? dialog.user : null}
        tenantOptions={tenantOptions}
        roleLabels={roleLabels}
        onClose={onClose}
      />

      {dialog?.kind === "name" && (
        <EditUserNameDialog
          userId={dialog.user.id}
          userEmail={dialog.user.email}
          currentFullName={dialog.user.full_name || ""}
          onClose={onClose}
        />
      )}

      {dialog?.kind === "resetPassword" && (
        <ResetPasswordDialog
          open
          onOpenChange={closeOnHide}
          userId={dialog.user.id}
          userEmail={dialog.user.email}
        />
      )}

      {dialog?.kind === "salesPersonAgencies" && (
        <EditSalesPersonAgenciesDialog
          open
          onOpenChange={closeOnHide}
          salesPerson={dialog.salesPerson}
        />
      )}

      {dialog?.kind === "managedAgencies" && (
        <EditManagedAgenciesDialog
          open
          onOpenChange={closeOnHide}
          user={dialog.manager}
        />
      )}
    </>
  );
}
