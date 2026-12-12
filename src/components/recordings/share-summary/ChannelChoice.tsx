import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Mail, MessageCircle } from "lucide-react";

/** The WhatsApp and email checkboxes. */
export function ChannelChoice(props: {
  sendWhatsApp: boolean;
  onSendWhatsAppChange: (on: boolean) => void;
  sendEmail: boolean;
  onSendEmailChange: (on: boolean) => void;
}) {
  return (
    <div className="space-y-3">
      <Label className="text-sm font-medium">אמצעי שליחה</Label>
      <div className="flex gap-4">
        <label className="flex items-center gap-2 cursor-pointer">
          <Checkbox
            checked={props.sendWhatsApp}
            onCheckedChange={(checked) => props.onSendWhatsAppChange(!!checked)}
          />
          <MessageCircle className="h-4 w-4 text-green-600" />
          <span className="text-sm">וואטסאפ</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <Checkbox
            checked={props.sendEmail}
            onCheckedChange={(checked) => props.onSendEmailChange(!!checked)}
          />
          <Mail className="h-4 w-4 text-blue-600" />
          <span className="text-sm">אימייל</span>
        </label>
      </div>
    </div>
  );
}
