import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ReportSenderPicker } from "@/components/report-sender/ReportSenderPicker";
import type { ReportSenderChoice } from "@/components/report-sender/useReportSenderChoice";
import { GroupCombobox } from "../GroupCombobox";

type Group = { id: string; group_name: string; group_chat_id: string };

/** The sending line, the group to send to, or a phone number instead. */
export function WhatsAppTargetFields(props: {
  waSender: ReportSenderChoice;
  groups: Array<Group> | undefined;
  groupId: string;
  onGroupIdChange: (groupId: string) => void;
  phone: string;
  onPhoneChange: (phone: string) => void;
}) {
  return (
    <div className="space-y-3 p-3 border rounded-lg bg-muted/30">
      <ReportSenderPicker
        choice={props.waSender}
        groups={props.groups}
        groupId={props.groupId}
      />
      <div>
        <Label className="text-sm">קבוצת וואטסאפ (חיפוש לפי שם)</Label>
        <GroupCombobox
          groups={props.groups || []}
          value={props.groupId}
          onChange={props.onGroupIdChange}
        />
      </div>
      <div>
        <Label htmlFor="summary-direct-phone" className="text-sm">
          או מספר טלפון ישיר
        </Label>
        <Input
          id="summary-direct-phone"
          value={props.phone}
          onChange={(e) => props.onPhoneChange(e.target.value)}
          placeholder="05xxxxxxxx"
          dir="ltr"
        />
        <p className="text-xs text-muted-foreground mt-1">
          אם נבחרה קבוצה — היא תקבל עדיפות. אחרת תישלח הודעה למספר.
        </p>
      </div>
    </div>
  );
}
