/**
 * Per-trigger test panel that opens from StepConfigPanel. Each trigger type
 * shows its own inputs and runs only this automation, in test mode.
 */
import { useState } from "react";
import { Loader2, Play } from "lucide-react";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { PayloadFields } from "./PayloadFields";
import { prefillFromRecord } from "./prefillFromRecord";
import { RecordPicker, RecordSourceToggle } from "./RecordPicker";
import { TestRunResult } from "./TestRunResult";
import {
  getDefaultPayload,
  getFieldDefs,
  triggerKind,
} from "./triggerDefaults";
import { TriggerTestHeader } from "./TriggerTestHeader";
import { RealRunNote, ScheduledNote } from "./TriggerTestNotes";
import type { TestPayload, TestRecord, TriggerTestPanelProps } from "./types";
import { useTestRecords } from "./useTestRecords";
import { useTriggerTestRun } from "./useTriggerTestRun";

export function TriggerTestPanel({
  open,
  onOpenChange,
  automationId,
  automationName,
  triggerType,
}: TriggerTestPanelProps) {
  const { tenantId } = useCurrentTenant();
  const [payload, setPayload] = useState<TestPayload>(() =>
    getDefaultPayload(triggerType),
  );
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [showRawResult, setShowRawResult] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [useExistingEntity, setUseExistingEntity] = useState(false);
  const kind = triggerKind(triggerType);
  const records = useTestRecords(
    kind,
    tenantId,
    searchQuery,
    useExistingEntity,
  );
  const run = useTriggerTestRun({
    tenantId,
    automationId,
    automationName,
    triggerType,
    payload,
  });

  function handleFieldChange(key: string, value: string) {
    if (key !== "_json_payload") {
      setPayload((prev) => ({ ...prev, [key]: value }));
      return;
    }
    try {
      setPayload(JSON.parse(value));
      setJsonError(null);
    } catch {
      setJsonError("JSON לא תקין");
      setPayload((prev) => ({ ...prev, _raw_json: value }));
    }
  }

  function handleSelectEntity(entity: TestRecord) {
    setSelectedEntityId(entity.id);
    setPayload(prefillFromRecord(triggerType, kind, entity));
  }

  const canPickEntity = kind.hasRecords && useExistingEntity;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        className="w-[380px] sm:w-[420px] overflow-y-auto"
        dir="rtl"
      >
        <TriggerTestHeader
          triggerType={triggerType}
          automationName={automationName}
        />
        <div className="mt-6 space-y-5">
          {kind.isScheduled && <ScheduledNote />}
          {kind.hasRecords && (
            <RecordSourceToggle
              useExisting={useExistingEntity}
              onChange={setUseExistingEntity}
            />
          )}
          {canPickEntity && (
            <RecordPicker
              kind={kind}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              records={records}
              selectedId={selectedEntityId}
              onSelect={handleSelectEntity}
            />
          )}
          {!kind.isScheduled && (!canPickEntity || !useExistingEntity) && (
            <PayloadFields
              isJsonOnly={kind.isJsonOnly}
              fieldDefs={getFieldDefs(triggerType)}
              payload={payload}
              jsonError={jsonError}
              onFieldChange={handleFieldChange}
            />
          )}
          <Button
            className="w-full"
            onClick={run.handleRun}
            disabled={run.isRunning || !!jsonError}
            size="lg"
          >
            {run.isRunning ? (
              <>
                <Loader2 className="h-4 w-4 ml-2 animate-spin" />
                מריץ...
              </>
            ) : (
              <>
                <Play className="h-4 w-4 ml-2" />
                הרץ בדיקה
              </>
            )}
          </Button>
          {run.testResult && (
            <TestRunResult
              result={run.testResult}
              showRaw={showRawResult}
              onToggleRaw={() => setShowRawResult((v) => !v)}
            />
          )}
          <RealRunNote />
        </div>
      </SheetContent>
    </Sheet>
  );
}
