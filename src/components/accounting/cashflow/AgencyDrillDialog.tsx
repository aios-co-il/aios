import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fmt, monthLabel } from "./cashflowFormat";
import type { CashFlowData } from "./cashflowTypes";
import { type DrillLine, expenseLines, incomeLines } from "./drillLines";
import type { CollectedIncome, PaidExpense } from "./useCashFlowPayments";

/** Marking the month's money collected or paid, and undoing it. */
interface SettleActions {
  markIncome: (income: CollectedIncome) => void;
  unmarkIncome: (id: string) => void;
  markExpense: (expense: PaidExpense) => void;
  unmarkExpense: (id: string) => void;
}

/** One agency's expected income and expenses this month, each with a collected or paid switch. */
export function AgencyDrillDialog({
  agency,
  onClose,
  data,
  actions,
}: {
  agency: { id: string; name: string } | null;
  onClose: () => void;
  data: CashFlowData;
  actions: SettleActions;
}) {
  return (
    <Dialog open={!!agency} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="max-w-3xl max-h-[85vh] overflow-y-auto"
        dir="rtl"
      >
        <DialogHeader>
          <DialogTitle>
            {agency?.name} — פירוט {monthLabel(data.selectedMonth)}
          </DialogTitle>
        </DialogHeader>
        {agency && (
          <div className="space-y-6">
            <DrillTable
              title="הכנסות"
              titleClass="text-green-700"
              itemHeader="לקוח / פריט"
              settledHeader="נגבה?"
              lines={incomeLines(agency.id, data)}
              onSettle={actions.markIncome}
              onUnsettle={actions.unmarkIncome}
            />
            <DrillTable
              title="הוצאות"
              titleClass="text-red-700"
              itemHeader="פריט"
              settledHeader="שולם?"
              lines={expenseLines(agency.id, data)}
              onSettle={actions.markExpense}
              onUnsettle={actions.unmarkExpense}
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** A table of expected items with a switch that marks each one settled or not. */
function DrillTable<T>({
  title,
  titleClass,
  itemHeader,
  settledHeader,
  lines,
  onSettle,
  onUnsettle,
}: {
  title: string;
  titleClass: string;
  itemHeader: string;
  settledHeader: string;
  lines: Array<DrillLine<T>>;
  onSettle: (settle: T) => void;
  onUnsettle: (id: string) => void;
}) {
  return (
    <div>
      <h4 className={`font-semibold mb-2 ${titleClass}`}>{title}</h4>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="text-right">{itemHeader}</TableHead>
            <TableHead className="text-right">סוג</TableHead>
            <TableHead className="text-right">סכום</TableHead>
            <TableHead className="text-right">{settledHeader}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {lines.map((line) => (
            <TableRow key={line.key}>
              <TableCell>{line.label}</TableCell>
              <TableCell className="text-muted-foreground text-xs">
                {line.kind}
              </TableCell>
              <TableCell>{fmt(line.amount)}</TableCell>
              <TableCell>
                <Switch
                  checked={!!line.settledId}
                  onCheckedChange={(v) => {
                    if (v) {
                      onSettle(line.settle);
                    } else if (line.settledId) {
                      onUnsettle(line.settledId);
                    }
                  }}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
