import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";

/** The recipient's address and whether to send from AIOS or the user's Gmail. */
export function EmailTargetFields(props: {
  address: string;
  onAddressChange: (address: string) => void;
  sender: "aios" | "gmail";
  onSenderChange: (sender: "aios" | "gmail") => void;
  gmailEmail: string | null | undefined;
}) {
  const { gmailEmail } = props;
  return (
    <div className="space-y-3 p-3 border rounded-lg bg-muted/30">
      <div>
        <Label htmlFor="summary-email" className="text-sm">
          כתובת אימייל של הנמען
        </Label>
        <Input
          id="summary-email"
          type="email"
          value={props.address}
          onChange={(e) => props.onAddressChange(e.target.value)}
          placeholder="example@email.com"
          dir="ltr"
        />
      </div>
      <div>
        <Label className="text-sm mb-2 block">שלח מ-</Label>
        <RadioGroup
          value={props.sender}
          onValueChange={(v) => props.onSenderChange(v as "aios" | "gmail")}
          className="space-y-1"
        >
          <label className="flex items-center gap-2 cursor-pointer text-sm">
            <RadioGroupItem value="aios" id="summary-sender-aios" />
            <span>
              AIOS{" "}
              <span className="text-muted-foreground text-xs">
                (noreply@aios.co.il)
              </span>
            </span>
          </label>
          <label
            className={cn(
              "flex items-center gap-2 text-sm",
              gmailEmail ? "cursor-pointer" : "cursor-not-allowed opacity-50",
            )}
          >
            <RadioGroupItem
              value="gmail"
              id="summary-sender-gmail"
              disabled={!gmailEmail}
            />
            <span>
              Gmail שלי{" "}
              {gmailEmail ? (
                <span className="text-muted-foreground text-xs">
                  ({gmailEmail})
                </span>
              ) : (
                <span className="text-muted-foreground text-xs">
                  (לא מחובר)
                </span>
              )}
            </span>
          </label>
        </RadioGroup>
      </div>
    </div>
  );
}
