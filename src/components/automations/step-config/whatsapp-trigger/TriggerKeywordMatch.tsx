import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { TriggerConfigChange, WhatsAppTriggerSettings } from "./types";

/** How the keywords match: anywhere in the text, or as a call to that person. */
export function TriggerKeywordMatch({
  match = "contains",
  mentionPhones = "",
  onConfigChange,
}: {
  match: WhatsAppTriggerSettings["keyword_match"];
  mentionPhones: string | undefined;
  onConfigChange: TriggerConfigChange;
}) {
  return (
    <div className="space-y-2">
      <Label className="text-right block">אופן ההתאמה</Label>
      <Select
        value={match}
        onValueChange={(value) => onConfigChange("keyword_match", value)}
      >
        <SelectTrigger aria-label="אופן ההתאמה" className="text-right">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="contains">ההודעה מכילה את המילה</SelectItem>
          <SelectItem value="addressed">פונים לאדם בשמו או בתיוג</SelectItem>
        </SelectContent>
      </Select>
      {match === "addressed" && (
        <>
          <Label htmlFor="trigger-mention-phones" className="text-right block">
            המספר של האדם
          </Label>
          <Input
            id="trigger-mention-phones"
            value={mentionPhones}
            onChange={(e) => onConfigChange("mention_phones", e.target.value)}
            placeholder="0501234567, 972521234567"
            className="text-right"
          />
          <p className="text-xs text-muted-foreground text-right">
            האוטומציה תפעל כשמתייגים את המספר או פונים לאדם באחד השמות שבמילות
            המפתח. שם של ליד, שם בתוך מילה אחרת או הודעה שרק מזכירה אותו לא
            יפעילו אותה. בלי מספר, תיוגים לא יזוהו וגם הודעות של האדם עצמו
            עלולות להפעיל אותה.
          </p>
        </>
      )}
    </div>
  );
}
