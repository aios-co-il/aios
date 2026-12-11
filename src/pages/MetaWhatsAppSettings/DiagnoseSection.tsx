import { Loader2, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { useDiagnose } from "./useLineActions";

type Props = { diagnoseMutation: ReturnType<typeof useDiagnose> };

/** Runs the Meta configuration check and shows what it returned. */
export function DiagnoseSection({ diagnoseMutation }: Props) {
  return (
    <div className="space-y-2">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => diagnoseMutation.mutate()}
        disabled={diagnoseMutation.isPending}
      >
        {diagnoseMutation.isPending ? (
          <Loader2 className="ml-2 h-4 w-4 animate-spin" />
        ) : (
          <Stethoscope className="ml-2 h-4 w-4" />
        )}
        בדיקת תצורת Meta
      </Button>
      {diagnoseMutation.data && (
        <pre
          dir="ltr"
          className="max-h-64 overflow-auto rounded-md bg-muted p-3 text-left font-mono text-[11px]"
        >
          {JSON.stringify(diagnoseMutation.data, null, 2)}
        </pre>
      )}
    </div>
  );
}
