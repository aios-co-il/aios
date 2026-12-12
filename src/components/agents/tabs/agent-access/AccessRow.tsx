import { Switch } from "@/components/ui/switch";

/** One switch row: on means the agent may use the item. */
export function AccessRow({
  on,
  label,
  sub,
  onToggle,
}: {
  on: boolean;
  label: string;
  sub?: string;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <Switch checked={on} onCheckedChange={onToggle} />
      <div className="flex-1 text-right">
        <span className="text-sm">{label}</span>
        {sub && (
          <span className="text-[11px] text-muted-foreground block">{sub}</span>
        )}
      </div>
    </div>
  );
}
