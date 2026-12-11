import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { TableCell, TableRow } from "@/components/ui/table";
import { SupplierCell } from "./SupplierCell";
import type { InvoiceResult, InvoiceSupplier } from "./types";

/** One reviewed attachment: editable name and amount, sender, supplier, file and status. */
export function InvoiceResultRow({
  position,
  result: r,
  suppliers,
  onUpdate,
}: {
  position: number;
  result: InvoiceResult;
  suppliers: Array<InvoiceSupplier>;
  onUpdate: (updates: Partial<InvoiceResult>) => void;
}) {
  return (
    <TableRow className={r.saved ? "opacity-60" : ""}>
      <TableCell className="text-muted-foreground text-xs">
        {position}
      </TableCell>
      <TableCell>
        <Input
          value={r.invoiceName || ""}
          onChange={(e) => onUpdate({ invoiceName: e.target.value })}
          className="h-8 text-sm"
          disabled={r.saved}
        />
      </TableCell>
      <TableCell>
        <Input
          type="number"
          value={r.invoiceAmount || ""}
          onChange={(e) =>
            onUpdate({ invoiceAmount: parseFloat(e.target.value) || 0 })
          }
          className="h-8 text-sm w-24"
          disabled={r.saved}
        />
      </TableCell>
      <TableCell className="text-xs text-muted-foreground truncate max-w-[150px]">
        {r.fromEmail || r.from || "-"}
      </TableCell>
      <TableCell>
        <SupplierCell result={r} suppliers={suppliers} onUpdate={onUpdate} />
      </TableCell>
      <TableCell className="text-xs text-muted-foreground truncate max-w-[120px]">
        {r.filename || "-"}
      </TableCell>
      <TableCell>
        {r.saved ? (
          <Check className="h-4 w-4 text-green-500" />
        ) : r.aiExtracted ? (
          <Badge variant="secondary" className="text-[10px]">
            AI
          </Badge>
        ) : null}
      </TableCell>
    </TableRow>
  );
}
