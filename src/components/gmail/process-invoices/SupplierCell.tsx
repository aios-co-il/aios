import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { InvoiceResult, InvoiceSupplier } from "./types";

/** The chosen supplier's name once saved; until then a picker. */
export function SupplierCell({
  result,
  suppliers,
  onUpdate,
}: {
  result: InvoiceResult;
  suppliers: Array<InvoiceSupplier>;
  onUpdate: (updates: Partial<InvoiceResult>) => void;
}) {
  if (result.saved) {
    return (
      <span className="text-sm">
        {suppliers.find((s) => s.id === result.selectedSupplierId)?.name || "-"}
      </span>
    );
  }

  return (
    <Select
      value={result.selectedSupplierId || ""}
      onValueChange={(v) => onUpdate({ selectedSupplierId: v })}
    >
      <SelectTrigger className="h-8 text-sm">
        <SelectValue placeholder="בחר ספק..." />
      </SelectTrigger>
      <SelectContent>
        {suppliers.map((s) => (
          <SelectItem key={s.id} value={s.id}>
            {s.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
