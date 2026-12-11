import { FileText, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { SeoMonthStatus } from "./monthlyWorkTypes";
import type { SeoMonthlyWorkView } from "./useSeoMonthlyWorkTab";

/** Title row with the month and trend pickers and the save button. */
export function MonthlyWorkHeader({ view }: { view: SeoMonthlyWorkView }) {
  const { editor, saveMutation, data } = view;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <CardTitle className="text-base flex items-center gap-2">
        <FileText className="h-4 w-4" />
        עבודה שבוצעה החודש
      </CardTitle>
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={view.selectedMonth}
          onValueChange={(v) => view.setSelectedMonth(v)}
        >
          <SelectTrigger className="w-full min-w-0 sm:w-[180px] h-8 text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {view.monthOptions.map((m) => (
              <SelectItem key={m.value} value={m.value}>
                {m.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={editor.status}
          onValueChange={(v) => editor.changeStatus(v as SeoMonthStatus)}
        >
          <SelectTrigger className="w-full min-w-0 sm:w-[130px] h-8 text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="up">עלייה ↑</SelectItem>
            <SelectItem value="stable">יציב →</SelectItem>
            <SelectItem value="down">ירידה ↓</SelectItem>
          </SelectContent>
        </Select>
        <Button
          size="sm"
          className="h-8 gap-1.5"
          disabled={!editor.dirty || saveMutation.isPending || data.isLoading}
          onClick={() => saveMutation.mutate()}
        >
          {saveMutation.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          שמור
        </Button>
      </div>
    </div>
  );
}
