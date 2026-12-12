import { Wallet } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fmt, monthLabel, UNASSIGNED } from "./cashflowFormat";
import type { AgencyRow, CashFlowTotals } from "./cashflowTypes";

/** Column titles of the summary table, after the agency name. */
const COLUMNS = [
  "הכנסות צפויות",
  "הכנסות בפועל",
  "הוצאות צפויות",
  "הוצאות בפועל",
  "תזרים צפוי",
  "תזרים בפועל",
  "פער",
];

/** Colors of the actual amounts: agency rows are lighter than the totals row. */
const ACTUAL_TONES = {
  row: { income: "text-green-600", expense: "text-red-600" },
  total: { income: "text-green-700", expense: "text-red-700" },
};

/** Each agency's month and the totals; clicking an agency opens its details. */
export function AgencySummaryTable({
  selectedMonth,
  rows,
  totals,
  onOpenAgency,
}: {
  selectedMonth: string;
  rows: Array<AgencyRow>;
  totals: CashFlowTotals;
  onOpenAgency: (agency: { id: string; name: string }) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Wallet className="h-5 w-5" />
          סיכום לפי סוכנות — {monthLabel(selectedMonth)}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-right">סוכנות</TableHead>
                {COLUMNS.map((title) => (
                  <TableHead key={title} className="text-right">
                    {title}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow
                  key={r.id}
                  className="cursor-pointer"
                  onClick={() =>
                    r.id !== UNASSIGNED &&
                    onOpenAgency({ id: r.id, name: r.name })
                  }
                >
                  <TableCell className="font-medium">{r.name}</TableCell>
                  <MoneyCells money={r} tone="row" />
                </TableRow>
              ))}
              <TableRow className="font-bold bg-muted/40">
                <TableCell>סה״כ</TableCell>
                <MoneyCells money={totals} tone="total" />
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

/** The four amounts, the expected and actual nets and the gap, colored by sign. */
function MoneyCells({
  money,
  tone,
}: {
  money: CashFlowTotals;
  tone: keyof typeof ACTUAL_TONES;
}) {
  const netE = money.expectedIncome - money.expectedExpense;
  const netA = money.actualIncome - money.actualExpense;
  return (
    <>
      <TableCell>{fmt(money.expectedIncome)}</TableCell>
      <TableCell className={ACTUAL_TONES[tone].income}>
        {fmt(money.actualIncome)}
      </TableCell>
      <TableCell>{fmt(money.expectedExpense)}</TableCell>
      <TableCell className={ACTUAL_TONES[tone].expense}>
        {fmt(money.actualExpense)}
      </TableCell>
      <SignedCell value={netE} />
      <SignedCell value={netA} />
      <SignedCell value={netA - netE} />
    </>
  );
}

/** An amount in green when zero or more, red when negative. */
function SignedCell({ value }: { value: number }) {
  return (
    <TableCell className={value >= 0 ? "text-green-700" : "text-red-700"}>
      {fmt(value)}
    </TableCell>
  );
}
