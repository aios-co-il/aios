import { Users } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useTerminology } from "@/hooks/useTerminology";

interface CampaignerFilterSelectProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  campaigners: Array<{ id: string; full_name: string }>;
  stacked: boolean;
}

export function CampaignerFilterSelect({
  value,
  onChange,
  disabled,
  campaigners,
  stacked,
}: CampaignerFilterSelectProps) {
  const { t } = useTerminology();
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger
        className={cn(
          "text-xs bg-card gap-1 px-2",
          stacked ? "h-10 w-full" : "h-8 w-[132px]",
        )}
      >
        <Users className="h-3.5 w-3.5 shrink-0" />
        <SelectValue placeholder={t("role_campaigner")} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="mine_assigned">שלי וששייכתי</SelectItem>
        <SelectItem value="mine">שלי בלבד</SelectItem>
        <SelectItem value="all">כל ה{t("role_campaigner", true)}</SelectItem>
        <SelectItem value="none">ללא שיוך</SelectItem>
        {campaigners.map((campaigner) => (
          <SelectItem key={campaigner.id} value={campaigner.id}>
            {campaigner.full_name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
