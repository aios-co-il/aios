import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { LeadImportModel } from "./useLeadImport";

/** The first five rows as the mapped fields. */
export function PreviewTable({ m }: { m: LeadImportModel }) {
  const { mappedFields, previewData } = m;
  return (
    <>
      <div className="text-sm font-medium">תצוגה מקדימה (5 שורות ראשונות):</div>
      <div className="h-[200px] overflow-auto border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              {mappedFields.map((field) => (
                <TableHead key={field.key} className="whitespace-nowrap">
                  {field.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {previewData.map((row, idx) => (
              <TableRow key={idx}>
                {mappedFields.map((field) => (
                  <TableCell key={field.key} className="max-w-[150px] truncate">
                    {row[field.key] ?? "-"}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
