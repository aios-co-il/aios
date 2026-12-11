import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Icon button that re-pulls live Search Console data. */
export function GscRefreshButton({
  onClick,
  disabled,
  spinning,
}: {
  onClick: () => void;
  disabled: boolean;
  spinning: boolean;
}) {
  return (
    <Button
      variant="ghost"
      size="sm"
      className="h-7 w-7 p-0"
      title="רענון נתוני Google Search Console"
      onClick={onClick}
      disabled={disabled}
    >
      <RefreshCw className={`h-3 w-3 ${spinning ? "animate-spin" : ""}`} />
    </Button>
  );
}
