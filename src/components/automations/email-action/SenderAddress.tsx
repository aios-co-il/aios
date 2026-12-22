import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SenderDomainSelect } from "./SenderDomainSelect";
import { SenderFromFields, type SenderConfig } from "./SenderFromFields";
import { useSenderDomain } from "./useSenderDomain";

interface SenderAddressProps {
  configuration: SenderConfig | null | undefined;
  onConfigChange: (key: string, value: string) => void;
}

/** The From address (domain, default or custom sender) and the Reply-To. */
export function SenderAddress({
  configuration,
  onConfigChange,
}: SenderAddressProps) {
  const { isLoading, domains, selectedDomain } = useSenderDomain(
    configuration?.sender_domain_id,
    onConfigChange,
  );
  return (
    <div className="space-y-2 rounded-lg border p-3">
      <Label className="text-right block">כתובת שולח (From)</Label>
      {isLoading ? (
        <p className="text-xs text-muted-foreground text-right">
          טוען דומיינים...
        </p>
      ) : domains.length === 0 ? (
        <p className="text-xs text-destructive text-right">
          לא הוגדר דומיין שליחה לארגון. הוסף דומיין מאומת בדיוור → הגדרות שולח
          לפני שליחת אימייל.
        </p>
      ) : (
        <>
          <SenderDomainSelect
            value={configuration?.sender_domain_id || selectedDomain?.id || ""}
            domains={domains}
            onChange={(v) => onConfigChange("sender_domain_id", v)}
          />
          <SenderFromFields
            configuration={configuration}
            selectedDomain={selectedDomain}
            onConfigChange={onConfigChange}
          />
        </>
      )}

      <div className="space-y-2 pt-1">
        <Label className="text-right block text-xs">
          Reply-To (לאן יגיעו תשובות — אופציונלי)
        </Label>
        <Input
          type="email"
          value={configuration?.reply_to || ""}
          onChange={(e) => onConfigChange("reply_to", e.target.value)}
          placeholder="david@gmail.com"
          dir="ltr"
          className="text-right"
        />
      </div>
    </div>
  );
}
