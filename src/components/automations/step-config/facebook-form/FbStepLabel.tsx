import { Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";

/** A numbered step heading of the picker. */
export function FbStepLabel({ step, text }: { step: number; text: string }) {
  return (
    <Label className="text-right block font-medium">
      <span className="inline-flex items-center gap-2">
        <Badge
          variant="outline"
          className="rounded-full h-5 w-5 p-0 flex items-center justify-center text-xs"
        >
          {step}
        </Badge>
        {text}
      </span>
    </Label>
  );
}

/** The spinner a step shows while its list loads. */
export function FbStepLoading() {
  return (
    <div className="flex items-center justify-center py-3">
      <Loader2 className="h-4 w-4 animate-spin" />
    </div>
  );
}
