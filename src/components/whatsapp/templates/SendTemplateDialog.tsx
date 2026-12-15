import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { templateBody, templateHeaderLabel } from "./templateRules";
import type { MetaTemplate } from "./templateTypes";
import type { SendTemplateState } from "./useSendTemplate";

type Props = { state: SendTemplateState; displayPhone?: string };

/** Sends an approved template to one number with its body values. */
export function SendTemplateDialog({ state, displayPhone }: Props) {
  const { sendTemplate, setSendTemplate, sendMutation } = state;

  return (
    <Dialog
      open={Boolean(sendTemplate)}
      onOpenChange={(open) => !open && setSendTemplate(null)}
    >
      <DialogContent dir="rtl" className="max-w-lg">
        <DialogHeader>
          <DialogTitle>שליחת תבנית מאושרת</DialogTitle>
          <DialogDescription>
            שולח דרך {displayPhone || "מספר Meta WhatsApp המחובר"}.
          </DialogDescription>
        </DialogHeader>
        {sendTemplate && <SendFields state={state} template={sendTemplate} />}
        <DialogFooter>
          <Button variant="outline" onClick={() => setSendTemplate(null)}>
            ביטול
          </Button>
          <Button
            disabled={!state.canSend || sendMutation.isPending}
            onClick={() => sendMutation.mutate()}
          >
            {sendMutation.isPending ? (
              <Loader2 className="ml-2 h-4 w-4 animate-spin" />
            ) : (
              <Send className="ml-2 h-4 w-4" />
            )}
            שלח תבנית
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** The template preview, the recipient and a value per body variable. */
function SendFields({
  state,
  template,
}: {
  state: SendTemplateState;
  template: MetaTemplate;
}) {
  const { recipientPhone, setRecipientPhone, sendValues, setSendValues } =
    state;

  return (
    <div className="space-y-4">
      {templateHeaderLabel(template) && (
        <div className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
          כותרת: {templateHeaderLabel(template)}
        </div>
      )}
      <div className="rounded-md border bg-muted/40 p-3 text-sm whitespace-pre-wrap">
        {templateBody(template)}
      </div>
      <div className="space-y-2">
        <Label>מספר הנמען</Label>
        <Input
          dir="ltr"
          inputMode="tel"
          placeholder="0501234567"
          value={recipientPhone}
          onChange={(event) => setRecipientPhone(event.target.value)}
        />
      </div>
      {state.sendVariables.map((variable, index) => (
        <div className="space-y-2" key={variable}>
          <Label>ערך עבור {`{{${variable}}}`}</Label>
          <Input
            value={sendValues[index] ?? ""}
            onChange={(event) =>
              setSendValues((current) =>
                current.map((value, itemIndex) =>
                  itemIndex === index ? event.target.value : value,
                ),
              )
            }
          />
        </div>
      ))}
    </div>
  );
}
