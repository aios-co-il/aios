import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ParsedRow } from "./parseCsvRows";

/** The first ten parsed days and how many more there are. */
export function ImportPreview({ rows }: { rows: Array<ParsedRow> }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>תצוגה מקדימה</Label>
        <Badge variant="secondary">{rows.length} שורות</Badge>
      </div>
      <div className="border rounded-lg overflow-hidden max-h-64 overflow-y-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-right">תאריך</TableHead>
              <TableHead className="text-center">סשנים</TableHead>
              <TableHead className="text-center">משתמשים</TableHead>
              <TableHead className="text-center">צפיות</TableHead>
              <TableHead className="text-center">נטישה %</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.slice(0, 10).map((row, index) => (
              <TableRow key={index}>
                <TableCell>{row.date}</TableCell>
                <TableCell className="text-center">
                  {row.sessions ?? "-"}
                </TableCell>
                <TableCell className="text-center">
                  {row.users ?? "-"}
                </TableCell>
                <TableCell className="text-center">
                  {row.pageviews ?? "-"}
                </TableCell>
                <TableCell className="text-center">
                  {row.bounceRate ? `${row.bounceRate}%` : "-"}
                </TableCell>
              </TableRow>
            ))}
            {rows.length > 10 && (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="text-center text-muted-foreground"
                >
                  ... ועוד {rows.length - 10} שורות
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
