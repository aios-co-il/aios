import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { SenderDomain } from "@/hooks/useBroadcastDomains";
import { formatSenderEmail } from "@/lib/senderEmailDomain";

interface SenderDomainSelectProps {
  value: string;
  domains: Array<SenderDomain>;
  onChange: (id: string) => void;
}

/** Picks the verified Resend domain the step sends from. */
export function SenderDomainSelect({
  value,
  domains,
  onChange,
}: SenderDomainSelectProps) {
  return (
    <div className="space-y-2">
      <Label className="text-right block text-xs">דומיין מאומת ב-Resend</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="text-right">
          <SelectValue placeholder="בחר דומיין..." />
        </SelectTrigger>
        <SelectContent>
          {domains.map((d) => (
            <SelectItem key={d.id} value={d.id}>
              <span dir="ltr">
                {formatSenderEmail(d.default_local, d.domain)}
              </span>
              {d.from_name ? ` · ${d.from_name}` : ""}
              {d.is_default ? " (ברירת מחדל)" : ""}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
