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
import { OrgClaudeLineSelect } from "./OrgClaudeLineSelect";
import { OrgClaudeOwnerSelect } from "./OrgClaudeOwnerSelect";
import { OrgClaudePhones } from "./OrgClaudePhones";
import {
  type OrgClaudeDraft,
  parsePhones,
  useOrgClaudeEnabled,
  useSaveOrgClaude,
} from "./useOrgClaude";

const EMPTY: OrgClaudeDraft = {
  lineId: null,
  fireUrl: "",
  fireToken: "",
  wakeWord: "קלוד",
  phones: "",
  owner: null,
};

/**
 * Carmen settings → מוחות וחיבורים → "Claude של הארגון" (AIOS × Claude stage 1): an org admin
 * pastes their own Claude routine's API trigger (URL and token) for one WhatsApp line or all of
 * them, and sets the wake word and the phones that may wake it. Each line keeps its own routine, so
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

  if (!enabled.data) {
    return null;
  }

  function set(key: Exclude<keyof OrgClaudeDraft, "lineId" | "owner">) {
    return (value: string) => setDraft((d) => ({ ...d, [key]: value }));
  }

  function submit() {
    save.mutate(
      { ...draft, phones },
      {
        onSuccess: () => {
          toast.success(
            `החיבור נשמר${owner ? ` על שם ${owner.name}` : ""}. הודעה שמתחילה במילת ההפעלה תעיר את Claude`,
          );
          // The next line needs its own routine, so its fields start empty.
          setDraft((d) => ({ ...d, fireUrl: "", fireToken: "" }));
        },
        onError: (e) => toast.error(`השמירה נכשלה: ${e.message}`),
      },
    );
  }

  const phones = fixedPhone ?? draft.phones;
  // Without a phone the connection is saved and no message ever wakes it.
  const hasPhone = parsePhones(phones).length > 0;
  const routineFilled = draft.fireUrl.trim() && draft.fireToken.trim();
  const ready = routineFilled && draft.wakeWord.trim() && hasPhone;

  return (
    <Card dir="rtl">
      <CardHeader>
        <CardTitle className="text-base">
          {memberPhone ? "ה-Claude שלי בוואטסאפ" : "Claude של הארגון בוואטסאפ"}
        </CardTitle>
        <CardDescription>
          הודעה בקו של הארגון, {memberPhone ? "מהטלפון שלך" : "מטלפון שברשימה"},
          שמתחילה במילת ההפעלה, מעירה את המשימה (Routine) שלכם ב-Claude. בקו
          שבחרתם במפורש אין צורך במילה. התשובה חוזרת לאותה שיחה בלבד. אפשר לחבר
          לכל קו משימה אחרת: בוחרים קו, ממלאים ושומרים, וחוזרים על זה לקו הבא.
          ב-Claude: עריכת המשימה, Trigger, API, ואז Generate token.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <MyClaudeConnections tenantId={tenantId} />
        {canChooseOwner && (
          <OrgClaudeOwnerSelect
            tenantId={tenantId}
            value={owner}
            onChange={(next) => setDraft((d) => ({ ...d, owner: next }))}
          />
        )}
        <OrgClaudeLineSelect
          tenantId={tenantId}
          value={draft.lineId}
          onChange={(lineId) => setDraft((d) => ({ ...d, lineId }))}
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
          fixedPhone={fixedPhone}
          isMine={!owner}
          value={draft.phones}
          missing={Boolean(routineFilled) && !hasPhone}
          onChange={set("phones")}
        />
        <Button size="sm" disabled={!ready || save.isPending} onClick={submit}>
          שמירה
        </Button>
      </CardContent>
    </Card>
  );
}
