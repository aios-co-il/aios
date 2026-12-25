import { Switch } from "@/components/ui/switch";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useUserRole } from "@/hooks/useUserRole";
import {
  type ApprovalSetting,
  useApprovalSettings,
  useSaveApprovalSetting,
} from "./useOutboundApproval";

interface ApprovalSwitchProps {
  setting: ApprovalSetting;
  label: string;
  description: string;
}

/** One approval switch of the org; only its owners change it. */
export function ApprovalSwitch({
  setting,
  label,
  description,
}: ApprovalSwitchProps) {
  const { tenantId } = useCurrentTenant();
  const { isOwner, isAgencyOwner, isSuperAdmin } = useUserRole();
  const settings = useApprovalSettings(tenantId);
  const save = useSaveApprovalSetting(tenantId, setting);
  const canManage = isOwner || isAgencyOwner || isSuperAdmin;

  return (
    <label className="flex items-start justify-between gap-3">
      <span className="space-y-1">
        <span className="block font-medium">{label}</span>
        <span className="block text-sm text-muted-foreground">
          {description}
          {!canManage && " רק בעלי הארגון יכולים לשנות."}
        </span>
        {settings.error && (
          <span className="block text-sm text-destructive">
            לא הצלחתי לטעון את ההגדרה: {settings.error.message}
          </span>
        )}
      </span>
      <Switch
        className="shrink-0"
        aria-label={label}
        checked={settings.data?.[setting] ?? false}
        disabled={!canManage || settings.data === undefined || save.isPending}
        onCheckedChange={(required) => save.mutate(required)}
      />
    </label>
  );
}
