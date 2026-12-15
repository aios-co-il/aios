import { Phone } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

interface PhoneSettingsCardProps {
  personalPhone: string;
  onPersonalPhoneChange: (value: string) => void;
  virtualNumber: string;
  onVirtualNumberChange: (value: string) => void;
  autoRecord: boolean;
  onAutoRecordChange: (value: boolean) => void;
}

/** The numbers used for outgoing calls and the auto-record switch. */
export function PhoneSettingsCard(props: PhoneSettingsCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Phone className="h-5 w-5" />
          הגדרות טלפון
        </CardTitle>
        <CardDescription>המספרים שישמשו לשיחות יוצאות</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label>מספר אישי (המספר שמחייגים אליך קודם)</Label>
          <Input
            value={props.personalPhone}
            onChange={(e) => props.onPersonalPhoneChange(e.target.value)}
            placeholder="05X-XXXXXXX"
            dir="ltr"
          />
        </div>
        <div className="space-y-2">
          <Label>מספר וירטואלי (מה הלקוח רואה)</Label>
          <Input
            value={props.virtualNumber}
            onChange={(e) => props.onVirtualNumberChange(e.target.value)}
            placeholder="0X-XXXXXXX"
            dir="ltr"
          />
        </div>
        <div className="flex items-center justify-between">
          <Label>הקלטה אוטומטית</Label>
          <Switch
            checked={props.autoRecord}
            onCheckedChange={props.onAutoRecordChange}
          />
        </div>
      </CardContent>
    </Card>
  );
}
