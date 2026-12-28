import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MyClaudeConnections } from "./MyClaudeConnections";
import { OrgClaudeAccess } from "./OrgClaudeAccess";
import { OrgClaudeLineSelect } from "./OrgClaudeLineSelect";
import { OrgClaudeOwnerSelect } from "./OrgClaudeOwnerSelect";
import { OrgClaudePhones } from "./OrgClaudePhones";
import { allowedRows, useDraftAccess } from "./useDraftAccess";
import {
  type OrgClaudeDraft,
  useOrgClaudeEnabled,
  useSaveOrgClaude,
} from "./useOrgClaude";

const EMPTY: OrgClaudeDraft = {
  lineId: null,
  fireUrl: "",
  fireToken: "",
  wakeWord: "קלוד",
  access: {},
  owner: null,
};

/**
 * Carmen settings → מוחות וחיבורים → "Claude של הארגון" (AIOS × Claude stage 1): an org admin
 * pastes their own Claude routine's API trigger (URL and token) for one WhatsApp line or all of
 * them, and sets the wake word and who may wake it, there and later (OrgClaudeAccess). Each line keeps its own routine, so
 * saving one leaves the others. Shown only when the org has the switch on. The token is
 * written to Vault and never shown again.
 *
 * With memberPhone it is a member's own connection (MyClaudeCard): the admin set the phone, so the
 * member sees it and cannot change it; the database enforces the same.
 *
 * With canChooseOwner a super admin may save the connection for another member of the org.
 */
export function OrgClaudeCard({
  tenantId,
  memberPhone,
  canChooseOwner = false,
}: {
  tenantId: string;
  memberPhone?: string;
  canChooseOwner?: boolean;
}) {
  const enabled = useOrgClaudeEnabled(tenantId);
  const save = useSaveOrgClaude(tenantId);
  const [draft, setDraft] = useState<OrgClaudeDraft>(EMPTY);
  const { owner } = draft;
  // The phone an admin set for a member, which the route takes whatever is typed here.
  const fixedPhone = memberPhone ?? owner?.memberPhone ?? null;

  const access = useDraftAccess(
    tenantId,
    draft,
    Boolean(enabled.data) && !fixedPhone,
  );

  if (!enabled.data) {
    return null;
  }

  function set(key: "fireUrl" | "fireToken" | "wakeWord") {
    return (value: string) => setDraft((d) => ({ ...d, [key]: value }));
  }

  function submit() {
    save.mutate(
      { draft, phones, approve: access ? allowedRows(access) : [] },
      {
        onSuccess: () => {
          toast.success(
            `החיבור נשמר${owner ? ` על שם ${owner.name}` : ""}. הודעה שמתחילה במילת ההפעלה תעיר את Claude`,
          );
          // The next line needs its own routine, so its fields start empty.
          setDraft((d) => ({ ...d, fireUrl: "", fireToken: "" }));
        },
      },
    );
  }

  const phones = fixedPhone ? [fixedPhone] : (access?.allowed ?? []);
  // Without a phone the connection is saved and no message ever wakes it.
  const hasPhone = phones.length > 0;
  const routineFilled = draft.fireUrl.trim() && draft.fireToken.trim();
  const ready = routineFilled && draft.wakeWord.trim() && hasPhone;

  return (
    <Card dir="rtl">
      <CardHeader>
        <CardTitle className="text-base">
          {memberPhone ? "ה-Claude שלי בוואטסאפ" : "Claude של הארגון בוואטסאפ"}
        </CardTitle>
        <CardDescription>
          הודעה בקו של הארגון, {memberPhone ? "מהטלפון שלך" : "ממי שמורשה"},
          שמתחילה במילת ההפעלה, מעירה את המשימה (Routine) שלכם ב-Claude. בקו
          שבחרתם במפורש אין צורך במילה. התשובה חוזרת לאותה שיחה בלבד. אפשר לחבר
          לכל קו משימה אחרת: בוחרים קו, ממלאים ושומרים, וחוזרים על זה לקו הבא.
          ב-Claude: עריכת המשימה, Trigger, API, ואז Generate token.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <MyClaudeConnections tenantId={tenantId} />
        {!memberPhone && <OrgClaudeAccess tenantId={tenantId} />}
        {canChooseOwner && (
          <OrgClaudeOwnerSelect
            tenantId={tenantId}
            value={owner}
            onChange={(next) =>
              setDraft((d) => ({ ...d, owner: next, access: {} }))
            }
          />
        )}
        <OrgClaudeLineSelect
          tenantId={tenantId}
          value={draft.lineId}
          onChange={(lineId) => setDraft((d) => ({ ...d, lineId, access: {} }))}
        />
        <div className="space-y-1">
          <Label htmlFor="org-claude-url">כתובת ה-API של המשימה</Label>
          <Input
            id="org-claude-url"
            dir="ltr"
            placeholder="https://api.anthropic.com/v1/claude_code/routines/trig_…/fire"
            value={draft.fireUrl}
            onChange={(e) => set("fireUrl")(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="org-claude-token">טוקן</Label>
          <Input
            id="org-claude-token"
            dir="ltr"
            type="password"
            autoComplete="off"
            value={draft.fireToken}
            onChange={(e) => set("fireToken")(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="org-claude-word">מילת הפעלה</Label>
          <Input
            id="org-claude-word"
            value={draft.wakeWord}
            onChange={(e) => set("wakeWord")(e.target.value)}
          />
        </div>
        <OrgClaudePhones
          tenantId={tenantId}
          fixedPhone={fixedPhone}
          isMine={!owner}
          access={access}
          missing={Boolean(routineFilled) && !hasPhone}
          onChange={(userId, on) =>
            setDraft((d) => ({ ...d, access: { ...d.access, [userId]: on } }))
          }
        />
        <Button size="sm" disabled={!ready || save.isPending} onClick={submit}>
          שמירה
        </Button>
      </CardContent>
    </Card>
  );
}
