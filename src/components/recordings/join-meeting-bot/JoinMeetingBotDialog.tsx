import { Bot, Loader2 } from "lucide-react";
import { CarmenPortrait } from "@/components/carmen-profile/CarmenPortrait";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useMeetingBotIdentity } from "@/hooks/useMeetingBotIdentity";
import type { JoinMeetingBotDialogProps } from "./joinTypes";
import { LiveVoiceToggle } from "./LiveVoiceToggle";
import { MeetingTargetPicker } from "./MeetingTargetPicker";
import { useDispatchMeetingBot } from "./useDispatchMeetingBot";
import { useJoinForm } from "./useJoinForm";

/** Sends the assistant's meeting bot to a Zoom / Meet / Teams link, with who the summary is for. */
export function JoinMeetingBotDialog(props: JoinMeetingBotDialogProps) {
  const { open, onOpenChange } = props;
  const { assistantName, botName, portrait, portraitCustom } =
    useMeetingBotIdentity();
  const form = useJoinForm(props.agencies, props.defaultClientId);
  const dispatchMutation = useDispatchMeetingBot({
    tenantId: props.tenantId,
    form,
    assistantName,
    botName,
    onDone: () => onOpenChange(false),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CarmenPortrait
              image={portrait}
              custom={portraitCustom}
              className="h-9 w-9 shrink-0"
            />
            שלחי את {assistantName} לפגישה
          </DialogTitle>
          <DialogDescription>
            הדביקו קישור לפגישת Zoom, Google Meet או Microsoft Teams — גם בלי
            זימון ביומן. {assistantName} תופיע כמשתתפת גלויה בשם "{botName}",
            תקליט, תתמלל את כל הדוברים ותייצר סיכום ללקוח, לאיש צוות או לסוכנות.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div>
            <Label>קישור לפגישה *</Label>
            <Textarea
              value={form.meetingUrl}
              onChange={(e) => form.setMeetingUrl(e.target.value)}
              placeholder="https://zoom.us/j/... או meet.google.com/... או teams.microsoft.com/..."
              rows={2}
              dir="ltr"
              className="font-mono text-sm"
            />
          </div>

          <div>
            <Label>נושא הפגישה (אופציונלי)</Label>
            <Input
              value={form.meetingTopic}
              onChange={(e) => form.setMeetingTopic(e.target.value)}
              placeholder="לדוגמה: סטטוס קמפיין Q3"
            />
          </div>

          <div className="space-y-2">
            <Label>סוג הפגישה והשיוך</Label>
            <MeetingTargetPicker
              form={form}
              clients={props.clients}
              campaigners={props.campaigners}
              agencies={props.agencies}
            />
          </div>

          <LiveVoiceToggle
            tenantId={props.tenantId}
            assistantName={assistantName}
            checked={form.liveVoice}
            onChange={form.setLiveVoice}
          />

          <Button
            className="w-full"
            onClick={() => dispatchMutation.mutate()}
            disabled={
              !form.meetingUrl.trim() ||
              dispatchMutation.isPending ||
              (form.targetType !== "auto" && !form.targetId)
            }
          >
            {dispatchMutation.isPending ? (
              <Loader2 className="h-4 w-4 ml-2 animate-spin" />
            ) : (
              <Bot className="h-4 w-4 ml-2" />
            )}
            שלח את {assistantName}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
