import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { UserRole } from "@/hooks/useUserRole";
import { AgencyCheckboxList } from "./AgencyCheckboxList";
import { InviteClientsPicker } from "./InviteClientsPicker";
import { InviteIdentityFields } from "./InviteIdentityFields";
import { InviteTeamLinkFields } from "./InviteTeamLinkFields";
import { InviteTenantsField } from "./InviteTenantsField";
import { ModulePermissionsField } from "./ModulePermissionsField";
import { useInviteForm } from "./useInviteForm";
import type { TenantOption } from "./useInviteTenantOptions";
import { useInviteUser } from "./useInviteUser";
import type { InviteAgencyOption } from "./useInviteAgencyOptions";
import type { TeamOption } from "./userListTypes";

/** The "invite a new member" button and its dialog. */
export function InviteUserDialog(props: {
  tenantId: string | null | undefined;
  tenantName: string | undefined;
  roleLabels: Record<UserRole, string>;
  agencies: Array<InviteAgencyOption>;
  campaigners: Array<TeamOption>;
  salesPeople: Array<TeamOption>;
  tenantOptions: Array<TenantOption>;
  multiTenant: boolean;
  currentUserTenantId: string | null | undefined;
  /** Removes an existing member with this email from the organization. */
  onRemoveExisting: (email: string) => void;
}) {
  const { tenantId, multiTenant } = props;
  const form = useInviteForm(tenantId);
  // Clients can be assigned only in the current organization: the invite
  // sends clientIds to that tenant alone, so hide the picker when it is unselected.
  const invitesCurrentTenant =
    !multiTenant || (!!tenantId && form.tenantIds.includes(tenantId));
  const assignsClients = form.role === "campaigner" && invitesCurrentTenant;
  const invite = useInviteUser({
    tenantId,
    selectedTenantIds: form.tenantIds,
    multiTenant,
    currentUserTenantId: props.currentUserTenantId,
    onSent: form.closeAndReset,
    email: form.email,
    onRemoveExisting: props.onRemoveExisting,
  });

  return (
    <Dialog open={form.isOpen} onOpenChange={form.setIsOpen}>
      <DialogTrigger asChild>
        <Button className="w-full sm:w-auto">
          <UserPlus className="h-4 w-4 ml-2" />
          הזמן משתמש חדש
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[90dvh] overflow-hidden">
        <DialogHeader>
          <DialogTitle>הזמן משתמש חדש לארגון שלך</DialogTitle>
          <DialogDescription>
            המשתמש יקבל מייל מ-AIOS עם קישור ליצירת חשבון והצטרפות לארגון. אם
            בוחרים איש צוות קיים, המשתמש משויך אליו. בלי בחירה, כרטיס עם אותו
            אימייל משויך למשתמש, ואחרת נוצרת רשומה חדשה במודול אנשי צוות.
          </DialogDescription>
        </DialogHeader>
        {/* One scroll area between the fixed header and footer: nested
            scroll boxes trapped touch scrolling on phones. */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain -mx-6 px-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4" dir="rtl">
            {multiTenant && (
              <InviteTenantsField
                options={props.tenantOptions}
                tenantId={tenantId}
                tenantName={props.tenantName}
                value={form.tenantIds}
                onChange={form.setTenantIds}
              />
            )}
            <InviteIdentityFields form={form} roleLabels={props.roleLabels} />
            <InviteTeamLinkFields
              form={form}
              campaigners={props.campaigners}
              salesPeople={props.salesPeople}
            />
            <div className="md:col-span-2">
              <AgencyCheckboxList
                agencies={props.agencies}
                value={form.agencyIds}
                onChange={form.setAgencyIds}
                idPrefix="invite-agency"
              />
            </div>
            {assignsClients && (
              <div className="md:col-span-2">
                <InviteClientsPicker
                  tenantId={tenantId}
                  agencyIds={form.agencyIds}
                  value={form.clientIds}
                  onChange={form.setClientIds}
                />
              </div>
            )}
            <div className="md:col-span-2">
              <ModulePermissionsField
                value={form.modules}
                onChange={form.setModules}
                idPrefix="invite-perms"
              />
            </div>
          </div>
        </div>
        <div className="shrink-0 pt-4 border-t">
          <Button
            onClick={() =>
              invite.mutate({
                email: form.email,
                fullName: form.fullName || undefined,
                role: form.role,
                agencyIds: form.agencyIds,
                clientIds: assignsClients ? form.clientIds : [],
                modulePermissions: form.modules,
                campaignerId: form.campaignerId || undefined,
                salesPersonId: form.salesPersonId || undefined,
              })
            }
            disabled={
              !form.email ||
              invite.isPending ||
              (multiTenant && form.tenantIds.length === 0)
            }
            className="w-full"
          >
            {invite.isPending ? "שולח..." : "שלח הזמנה"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
