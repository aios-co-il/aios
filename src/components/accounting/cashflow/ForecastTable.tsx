import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fmt, monthLabel } from "./cashflowFormat";
import type { AgencyRow, ForecastMonth } from "./cashflowTypes";

/** Each agency's expected net for the next three months, with income − expense under it. */
export function ForecastTable({
  rows,
  forecast,
}: {
  rows: Array<AgencyRow>;
  forecast: Array<ForecastMonth>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">תחזית 3 חודשים קדימה</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-right">סוכנות</TableHead>
                {forecast.map((f) => (
                  <TableHead key={f.month} className="text-right">
                    {monthLabel(f.month)}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.name}</TableCell>
                  {forecast.map((f) => {
                    const a = f.perAgency[r.id] || { income: 0, expense: 0 };
                    const net = a.income - a.expense;
                    return (
                      <TableCell
                        key={f.month}
                        className={
                          net < 0
                            ? "text-red-600 font-medium"
                            : "text-green-700"
                        }
                      >
                        {fmt(net)}
                        <div className="text-xs text-muted-foreground">
                          {fmt(a.income)} − {fmt(a.expense)}
                        </div>
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
              <TableRow className="font-bold bg-muted/40">
                <TableCell>סה״כ</TableCell>
                {forecast.map((f) => {
                  const net = monthNet(f);
                  return (
                    <TableCell
                      key={f.month}
                      className={net < 0 ? "text-red-700" : "text-green-700"}
                    >
                      {fmt(net)}
                    </TableCell>
                  );
                })}
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

/** The month's expected income minus expense over all agencies. */
function monthNet(f: ForecastMonth): number {
  const sum = Object.values(f.perAgency).reduce(
    (acc, a) => ({
      income: acc.income + a.income,
      expense: acc.expense + a.expense,
    }),
    { income: 0, expense: 0 },
  );
  return sum.income - sum.expense;
}
