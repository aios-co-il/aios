import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { InvoiceResultRow } from "./InvoiceResultRow";
import type { InvoiceResult, InvoiceSupplier, UpdateResult } from "./types";

/** The editable table of reviewed attachments. */
export function InvoiceResultsTable({
  results,
  validResults,
  suppliers,
  updateResult,
}: {
  results: Array<InvoiceResult>;
  validResults: Array<InvoiceResult>;
  suppliers: Array<InvoiceSupplier>;
  updateResult: UpdateResult;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-10">#</TableHead>
          <TableHead>שם חשבונית</TableHead>
          <TableHead className="w-24">סכום</TableHead>
          <TableHead>שולח</TableHead>
          <TableHead className="w-48">ספק</TableHead>
          <TableHead className="w-32">קובץ</TableHead>
          <TableHead className="w-16">סטטוס</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {validResults.map((r, i) => (
          <InvoiceResultRow
            key={i}
            position={i + 1}
            result={r}
            suppliers={suppliers}
            onUpdate={(updates) => updateResult(results.indexOf(r), updates)}
          />
        ))}
      </TableBody>
    </Table>
  );
}
