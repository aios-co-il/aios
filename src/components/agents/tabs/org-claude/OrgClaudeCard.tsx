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
import { MyClaudeConnections } from "./MyClaudeConnections";
import { OrgClaudeAccess } from "./OrgClaudeAccess";
import { OrgClaudeLineSelect } from "./OrgClaudeLineSelect";
import { OrgClaudeOwnerSelect } from "./OrgClaudeOwnerSelect";
import { OrgClaudePhones } from "./OrgClaudePhones";
import { OrgClaudeReplaceWarning } from "./OrgClaudeReplaceWarning";
import {
  OrgClaudeRoutineFields,
  type RoutineFields,
} from "./OrgClaudeRoutineFields";
import { OrgClaudeSavedNotice } from "./OrgClaudeSavedNotice";
import { type ClaudeOwner, useClaudeOwners } from "./useClaudeOwners";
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
  const { owners } = useClaudeOwners(tenantId, canChooseOwner);
  // The member's phone may have changed since they were chosen, also by the save itself.
  const withLatestPhone = (chosen: ClaudeOwner | null) =>
    owners.find((o) => o.userId === chosen?.userId) ?? chosen;
  const owner = withLatestPhone(draft.owner);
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

  function set(change: RoutineFields) {
    setDraft((d) => ({ ...d, ...change }));
  }

  function submit() {
    save.mutate(
      {
        draft,
        phones: access?.keepsSaved ? null : phones,
        approve: access ? allowedRows(access) : [],
      },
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

  const saved = save.variables;
  const savedPhone = saved && withLatestPhone(saved.draft.owner)?.memberPhone;
  const justSaved = save.isSuccess && !draft.fireUrl && !draft.fireToken;
  const phones = fixedPhone ? [fixedPhone] : (access?.allowed ?? []);
  // A new connection without a phone would never wake; a saved one keeps what it has.
  const mayReach = phones.length > 0 || Boolean(access?.keepsSaved);
  const routineFilled = draft.fireUrl.trim() && draft.fireToken.trim();
  const ready = routineFilled && draft.wakeWord.trim() && mayReach;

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
        <OrgClaudeRoutineFields draft={draft} onChange={set} />
        <OrgClaudePhones
          tenantId={tenantId}
          fixedPhone={fixedPhone}
          isMine={!owner}
          access={access}
          missing={Boolean(routineFilled) && !mayReach}
          onChange={(userId, on) =>
            setDraft((d) => ({ ...d, access: { ...d.access, [userId]: on } }))
          }
        />
        {justSaved && saved ? (
          <OrgClaudeSavedNotice
            saved={saved.draft}
            phones={savedPhone ? [savedPhone] : saved.phones}
          />
        ) : (
          !memberPhone && (
            <OrgClaudeReplaceWarning tenantId={tenantId} draft={draft} />
          )
        )}
        <Button size="sm" disabled={!ready || save.isPending} onClick={submit}>
          שמירה
        </Button>
      </CardContent>
    </Card>
  );
}
