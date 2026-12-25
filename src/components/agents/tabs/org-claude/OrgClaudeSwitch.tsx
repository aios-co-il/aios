import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useOrgClaudeEnabled, useSetOrgClaudeEnabled } from "./useOrgClaude";

/**
 * Carmen settings → מוחות וחיבורים → "חיבור Claude לארגון": the org's AIOS × Claude switch
 * (tenant_claude_settings). Rendered for a super admin only, who is also the only one RLS lets
 * write it. While it is off, the org is not offered on the Claude sign-in page.
 */
export function OrgClaudeSwitch({ tenantId }: { tenantId: string }) {
  const enabled = useOrgClaudeEnabled(tenantId);
  const save = useSetOrgClaudeEnabled(tenantId);

  return (
    <Card className="p-4" dir="rtl">
      <label className="flex items-start justify-between gap-3">
        <span className="space-y-1">
          <span className="block font-medium">חיבור Claude לארגון</span>
          <span className="block text-sm text-muted-foreground">
            כשהמתג דולק, כל חבר בארגון יכול לחבר את ה-Claude שלו לנתוני הארגון
            ב-AIOS, ולוואטסאפ מחברים מנהלי הארגון ומי שהם אישרו. כיבוי עוצר מיד
            את כל החיבורים של הארגון.
          </span>
          {enabled.error && (
            <span className="block text-sm text-destructive">
              לא הצלחתי לטעון את ההגדרה: {enabled.error.message}
            </span>
          )}
        </span>
        <Switch
          className="shrink-0"
          aria-label="חיבור Claude לארגון"
          checked={enabled.data ?? false}
          disabled={enabled.data === undefined || save.isPending}
          onCheckedChange={(on) => save.mutate(on)}
        />
      </label>
    </Card>
  );
}
