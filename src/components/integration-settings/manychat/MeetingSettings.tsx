import { useState } from "react";
import { Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import type {
  ManyChatIntegrationState,
  MeetingFields,
} from "./useManyChatIntegration";

const CUSTOM_FIELDS: Array<{
  field: keyof MeetingFields;
  label: string;
  placeholder: string;
}> = [
  {
    field: "dateFieldId",
    label: "meeting_date Field ID",
    placeholder: "1234567",
  },
  {
    field: "timeFieldId",
    label: "meeting_time Field ID",
    placeholder: "1234568",
  },
  {
    field: "locationFieldId",
    label: "meeting_location Field ID",
    placeholder: "1234569",
  },
  {
    field: "contactNameFieldId",
    label: "contact_name Field ID",
    placeholder: "1234570",
  },
];

/** The collapsible meeting-notification trigger and custom field ids. */
export function MeetingSettings({
  state,
}: {
  state: ManyChatIntegrationState;
}) {
  const [open, setOpen] = useState(false);
  const { meeting, setMeetingField } = state;

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <Button variant="outline" className="w-full justify-between">
          <span className="flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            הגדרות הודעת פגישה
          </span>
          <span className="text-xs text-muted-foreground">
            {open ? "▲" : "▼"}
          </span>
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-4 mt-4">
        <Card className="p-4 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="triggerName">שם ה-Automation Trigger</Label>
            <Input
              id="triggerName"
              value={meeting.triggerName}
              onChange={(e) => setMeetingField("triggerName", e.target.value)}
              placeholder="meeting_scheduled"
              dir="ltr"
            />
            <p className="text-xs text-muted-foreground">
              שם ה-Flow ב-ManyChat שיופעל בעת קביעת פגישה
            </p>
          </div>
          <div className="border-t pt-4">
            <h4 className="text-sm font-medium mb-3">
              Custom Field IDs (אופציונלי)
            </h4>
            <p className="text-xs text-muted-foreground mb-3">
              הזן את ה-ID של כל Custom Field מ-ManyChat. ניתן למצוא ב-ManyChat →
              Settings → Custom Fields
            </p>
            <div className="grid grid-cols-2 gap-3">
              {CUSTOM_FIELDS.map(({ field, label, placeholder }) => (
                <div key={field} className="space-y-1">
                  <Label className="text-xs">{label}</Label>
                  <Input
                    value={meeting[field]}
                    onChange={(e) => setMeetingField(field, e.target.value)}
                    placeholder={placeholder}
                    dir="ltr"
                    className="h-9"
                  />
                </div>
              ))}
            </div>
          </div>
        </Card>
      </CollapsibleContent>
    </Collapsible>
  );
}
