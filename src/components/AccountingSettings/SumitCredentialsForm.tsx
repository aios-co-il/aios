import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Tables } from "@/integrations/supabase/types";
import type { useSumitSettingsForm } from "./useSumitSettingsForm";

/** API key and company id inputs with the test and save buttons. */
export function SumitCredentialsForm({
  integration,
  form,
  saving,
}: {
  integration: Tables<"tenant_integrations"> | null | undefined;
  form: ReturnType<typeof useSumitSettingsForm>;
  saving: boolean;
}) {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="api-key">מפתח API</Label>
        <Input
          id="api-key"
          type="password"
          placeholder="הזן את מפתח ה-API מ-Sumit"
          value={form.apiKey || integration?.api_key || ""}
          onChange={(e) => form.setApiKey(e.target.value)}
        />
        <p className="text-sm text-muted-foreground">
          ניתן למצוא את המפתח בהגדרות החשבון ב-Sumit
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="company-id">מזהה חברה</Label>
        <Input
          id="company-id"
          placeholder="הזן את מזהה החברה"
          value={form.companyId || integration?.company_id || ""}
          onChange={(e) => form.setCompanyId(e.target.value)}
        />
      </div>

      <div className="flex gap-3">
        <Button
          onClick={form.handleTestConnection}
          disabled={form.isTestingConnection || !form.apiKey || !form.companyId}
          variant="outline"
        >
          {form.isTestingConnection && (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          )}
          בדוק חיבור
        </Button>
        <Button onClick={form.handleSaveSettings} disabled={saving}>
          {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          שמור הגדרות
        </Button>
      </div>
    </div>
  );
}
