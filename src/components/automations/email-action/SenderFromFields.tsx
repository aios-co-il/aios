import { Input } from "@/components/ui/input";
import type { SenderDomain } from "@/hooks/useBroadcastDomains";
import { formatSenderEmail } from "@/lib/senderEmailDomain";

/** The sender settings this form reads from the step's configuration. */
export interface SenderConfig {
  from_mode?: string;
  from_name?: string;
  from_local?: string;
  reply_to?: string;
  sender_domain_id?: string;
}

interface SenderFromFieldsProps {
  configuration: SenderConfig | null | undefined;
  selectedDomain: SenderDomain | undefined;
  onConfigChange: (key: string, value: string) => void;
}

function modeClass(active: boolean): string {
  return `rounded border px-2 py-1 ${active ? "bg-primary text-primary-foreground" : ""}`;
}

/**
 * The From choice: the domain's default address, or a custom sender name and
 * local part on that domain.
 */
export function SenderFromFields({
  configuration,
  selectedDomain,
  onConfigChange,
}: SenderFromFieldsProps) {
  const fromMode = configuration?.from_mode || "default";
  return (
    <>
      <div className="flex flex-wrap gap-2 text-sm">
        <button
          type="button"
          onClick={() => onConfigChange("from_mode", "default")}
          className={modeClass(fromMode === "default")}
        >
          ברירת מחדל (
          <span dir="ltr">
            {selectedDomain
              ? formatSenderEmail(
                  selectedDomain.default_local,
                  selectedDomain.domain,
                )
              : ""}
          </span>
          )
        </button>
        <button
          type="button"
          onClick={() => onConfigChange("from_mode", "custom")}
          className={modeClass(fromMode === "custom")}
        >
          כתובת מותאמת
        </button>
      </div>

      {fromMode === "custom" && (
        <div className="space-y-2">
          <Input
            value={configuration?.from_name || ""}
            onChange={(e) => onConfigChange("from_name", e.target.value)}
            placeholder="שם השולח (לדוגמה: AIOS)"
            className="text-right"
          />
          <div className="flex items-center gap-1">
            <Input
              value={
                configuration?.from_local ||
                selectedDomain?.default_local ||
                "noreply"
              }
              onChange={(e) => onConfigChange("from_local", e.target.value)}
              placeholder="pdpsagot"
              className="flex-1"
              dir="ltr"
            />
            <span className="text-muted-foreground">@</span>
            <Input
              value={selectedDomain?.domain || ""}
              readOnly
              className="w-40 bg-muted"
              dir="ltr"
            />
          </div>
          <p className="text-xs text-muted-foreground text-right">
            דוגמה: <span dir="ltr">pdpsagot@aios.co.il</span> — רק הדומיין מאומת
            ב-Resend.
          </p>
        </div>
      )}
    </>
  );
}
