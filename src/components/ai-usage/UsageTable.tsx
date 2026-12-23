import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatUnitCost } from "@/lib/currency";
import type { UsageTotal } from "./summarize";

/** One table of totals: a name column, calls and cost in dollars. */
export function UsageTable({
  title,
  rows,
}: {
  title: string;
  rows: Array<UsageTotal>;
}) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium">{title}</h3>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="text-right">שם</TableHead>
            <TableHead className="text-right">קריאות</TableHead>
            <TableHead className="text-right">עלות</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.key}>
              <TableCell>{row.key}</TableCell>
              <TableCell>{row.calls.toLocaleString("he-IL")}</TableCell>
              <TableCell dir="ltr" className="text-right">
                {formatUnitCost(row.costUsd, "USD")}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
