import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { GrokAuthMode } from "./useProjectGrokSettings";

export type GrokWebhookForm = {
  grok_webhook_url: string;
  grok_webhook_auth: GrokAuthMode | "";
  grok_webhook_signature_header: string;
  grok_webhook_secret: string;
};

type Props = {
  idPrefix: string;
  form: GrokWebhookForm;
  secretLast4: string | null;
  onChange: (next: GrokWebhookForm) => void;
};

/** Whether a Claude routine's API address was pasted here, where only Grok's belongs. */
function isClaudeRoutineUrl(url: string): boolean {
  return /^https:\/\/api\.anthropic\.com\//i.test(url.trim());
}

/** Grok Bot routine webhook URL, auth mode, and optional new secret for Vault. */
export function GrokWebhookFields({
  idPrefix,
  form,
  secretLast4,
  onChange,
}: Props) {
  return (
    <div className="space-y-2 rounded border border-dashed p-2">
      <div className="text-sm font-medium">Grok Bot (webhook שגרה)</div>
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-grok-url`}>כתובת webhook</Label>
        <Input
          id={`${idPrefix}-grok-url`}
          dir="ltr"
          placeholder="https://api2.cursor.sh/automations/webhook/…"
          value={form.grok_webhook_url}
          onChange={(e) =>
            onChange({ ...form, grok_webhook_url: e.target.value })
          }
        />
        {isClaudeRoutineUrl(form.grok_webhook_url) && (
          <p role="alert" className="text-xs text-destructive">
            זו כתובת של משימה ב-Claude, והיא לא נשמרת כאן. מדביקים אותה ואת
            הטוקן בכרטיס "Claude של הארגון בוואטסאפ", בהמשך העמוד.
          </p>
        )}
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-grok-auth`}>אימות</Label>
        <Select
          value={form.grok_webhook_auth || "none"}
          onValueChange={(value) =>
            onChange({
              ...form,
              grok_webhook_auth:
                value === "none" ? "" : (value as GrokAuthMode),
            })
          }
        >
          <SelectTrigger id={`${idPrefix}-grok-auth`}>
            <SelectValue placeholder="בחר אימות" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">ללא</SelectItem>
            <SelectItem value="bearer">Bearer</SelectItem>
            <SelectItem value="hmac">HMAC (X-Hub-Signature-256)</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {form.grok_webhook_auth === "hmac" && (
        <div className="space-y-1">
          <Label htmlFor={`${idPrefix}-grok-header`}>שם כותרת חתימה</Label>
          <Input
            id={`${idPrefix}-grok-header`}
            dir="ltr"
            placeholder="X-Hub-Signature-256"
            value={form.grok_webhook_signature_header}
            onChange={(e) =>
              onChange({
                ...form,
                grok_webhook_signature_header: e.target.value,
              })
            }
          />
        </div>
      )}
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-grok-secret`}>
          סוד{secretLast4 ? ` (נשמר ···${secretLast4})` : ""}
        </Label>
        <Input
          id={`${idPrefix}-grok-secret`}
          dir="ltr"
          type="password"
          autoComplete="off"
          placeholder={
            secretLast4 ? "השאר ריק כדי לשמור את הקיים" : "הדבק מפתח"
          }
          value={form.grok_webhook_secret}
          onChange={(e) =>
            onChange({ ...form, grok_webhook_secret: e.target.value })
          }
        />
      </div>
    </div>
  );
}
