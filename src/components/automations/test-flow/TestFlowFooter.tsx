import { Loader2, TestTube } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import type { InputMode } from "./types";

interface TestFlowFooterProps {
  onClose: () => void;
  onRun: () => void;
  canRun: boolean;
  isRunning: boolean;
  inputMode: InputMode;
  selectedCount: number;
}

function runLabel(inputMode: InputMode, selectedCount: number) {
  if (inputMode === "manual") {
    return "הרץ טסט ידני";
  }
  return selectedCount > 1 ? `הרץ על ${selectedCount} לידים` : "הרץ טסט";
}

/** Close, and run the test (with a spinner while it runs). */
export function TestFlowFooter(props: TestFlowFooterProps) {
  return (
    <DialogFooter className="gap-2">
      <Button variant="outline" onClick={props.onClose}>
        סגור
      </Button>
      <Button onClick={props.onRun} disabled={!props.canRun || props.isRunning}>
        {props.isRunning ? (
          <>
            <Loader2 className="h-4 w-4 ml-2 animate-spin" />
            מריץ...
          </>
        ) : (
          <>
            <TestTube className="h-4 w-4 ml-2" />
            {runLabel(props.inputMode, props.selectedCount)}
          </>
        )}
      </Button>
    </DialogFooter>
  );
}
