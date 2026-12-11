import type { OAuthAuthorizationDetails } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import {
  type ConsentScope,
  type ConsentTenant,
  isClaudeRedirect,
} from "./oauthConsent";

/** Where the consent page is: loading, failed, or showing a request. */
export type ConsentState =
  | { step: "loading" }
  | { step: "error"; message: string }
  | {
      step: "ready";
      details: OAuthAuthorizationDetails;
      tenants: Array<ConsentTenant>;
    };

type BodyProps = {
  state: ConsentState;
  tenantId: string;
  scope: ConsentScope;
  busy: boolean;
  onTenant: (id: string) => void;
  onScope: (scope: ConsentScope) => void;
  onDecide: (approve: boolean) => void;
};

/** The consent card: the request, the org and scope pickers, and approve / deny. */
export function ConsentBody({
  state,
  tenantId,
  scope,
  busy,
  onTenant,
  onScope,
  onDecide,
}: BodyProps) {
  if (state.step === "loading") {
    return (
      <CardContent className="py-10 flex justify-center">
        <Loader2 className="h-6 w-6 animate-spin" />
      </CardContent>
    );
  }
  if (state.step === "error") {
    return (
      <CardHeader>
        <CardTitle>לא ניתן להשלים את החיבור</CardTitle>
        <CardDescription>{state.message}</CardDescription>
      </CardHeader>
    );
  }
  const { details, tenants } = state;
  const trusted = isClaudeRedirect(details.redirect_uri);
  return (
    <>
      <CardHeader>
        <CardTitle>חיבור {details.client.name || "אפליקציה"} ל-AIOS</CardTitle>
        <CardDescription>
          {details.user.email} · חוזר אל {new URL(details.redirect_uri).host}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {!trusted && (
          <p className="text-destructive text-sm">
            רק חיבורי Claude מאושרים כאן. אפשר לדחות את הבקשה.
          </p>
        )}
        {trusted && tenants.length === 0 && (
          <p className="text-sm">
            אין לך ארגון שבו חיבור Claude פעיל. פנה למנהל ה-AIOS שלך.
          </p>
        )}
        {trusted && tenants.length > 0 && (
          <>
            <div className="space-y-2">
              <Label>ארגון</Label>
              <Select value={tenantId} onValueChange={onTenant}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {tenants.map((t) => (
                    <SelectItem key={t.tenant_id} value={t.tenant_id}>
                      {t.tenant_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <RadioGroup
              value={scope}
              onValueChange={(v) => onScope(v === "write" ? "write" : "read")}
            >
              <div className="flex items-center gap-2">
                <RadioGroupItem value="read" id="scope-read" />
                <Label htmlFor="scope-read">קריאה בלבד</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="write" id="scope-write" />
                <Label htmlFor="scope-write">
                  קריאה וכתיבה לפי ההרשאות שלך (שליחות ומחיקות ממתינות לאישור)
                </Label>
              </div>
            </RadioGroup>
          </>
        )}
        <div className="flex gap-2">
          <Button
            disabled={busy || !trusted || !tenantId}
            onClick={() => onDecide(true)}
          >
            אישור
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => onDecide(false)}
          >
            דחייה
          </Button>
        </div>
      </CardContent>
    </>
  );
}
