import { CheckCircle2, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";

/** The active / inactive badge of a provider or shared integration. */
export function ActiveBadge({
  isActive,
  inactiveClassName,
}: {
  isActive: boolean;
  inactiveClassName?: string;
}) {
  return isActive ? (
    <Badge
      variant="default"
      className="bg-green-500/10 text-green-700 dark:text-green-400"
    >
      <CheckCircle2 className="h-3 w-3 ml-1" />
      פעיל
    </Badge>
  ) : (
    <Badge variant="secondary" className={inactiveClassName}>
      <XCircle className="h-3 w-3 ml-1" />
      לא פעיל
    </Badge>
  );
}
