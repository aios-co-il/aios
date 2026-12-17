import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

type Props = {
  copyClientDetails: boolean;
  onCopyClientDetails: (value: boolean) => void;
  cloneCarmen: boolean;
  onCloneCarmen: (value: boolean) => void;
  shareLlm: boolean;
  onShareLlm: (value: boolean) => void;
};

export function CreateOrgShareSwitches(props: Props) {
  return (
    <div className="space-y-3">
      <SwitchRow
        id="copy-client"
        label="העתק פרטי לקוח"
        hint="יוצר כרטיס לקוח בארגון החדש עם אנשי קשר ופרטי חיבור"
        checked={props.copyClientDetails}
        onCheckedChange={props.onCopyClientDetails}
      />
      <SwitchRow
        id="clone-carmen"
        label="צור כרמן"
        hint="משכפל את הסוכן (מושבת — ניתן להפעיל ידנית)"
        checked={props.cloneCarmen}
        onCheckedChange={props.onCloneCarmen}
      />
      <SwitchRow
        id="share-llm"
        label="שתף מפתח AI (LLM)"
        hint="הארגון החדש ישתמש במפתח ה-AI של הסוכנות שלך"
        checked={props.shareLlm}
        onCheckedChange={props.onShareLlm}
      />
    </div>
  );
}

function SwitchRow(input: {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  onCheckedChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <Label htmlFor={input.id} className="flex flex-col gap-0.5">
        <span>{input.label}</span>
        <span className="text-xs text-muted-foreground font-normal">
          {input.hint}
        </span>
      </Label>
      <Switch
        id={input.id}
        checked={input.checked}
        onCheckedChange={input.onCheckedChange}
      />
    </div>
  );
}
