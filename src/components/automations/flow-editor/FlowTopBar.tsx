import { ArrowRight, History, MessageSquare, Save, X, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { AddStepMenu } from "../AddStepMenu";
import { EntryCount } from "../entry-count/EntryCount";
import type { FlowNodeData } from "../FlowNode";
import { LeadRunButtons } from "../LeadRunButtons";

type StepType = FlowNodeData["step_type"];

interface FlowTopBarProps {
  closes: boolean;
  onBack: () => void;
  readOnly: boolean;
  automationId: string;
  name: string;
  onNameChange: (name: string) => void;
  active: boolean;
  onToggleActive: (active: boolean) => void;
  onAddTrigger: () => void;
  onAddStep: (stepType: StepType) => void;
  inserting: boolean;
  onInsert: (stepType: StepType) => void;
  onCancelInsert: () => void;
  hasManualTrigger: boolean;
  onManualTrigger: () => void;
  onHistory: () => void;
  saving: boolean;
  onSave: () => void;
}

/** The editor's top bar: back, name, on/off, add steps, run, history, save. */
export function FlowTopBar(p: FlowTopBarProps) {
  const editable = !p.readOnly;
  return (
    <div className="flex items-center gap-3 px-4 py-2 border-b bg-background flex-wrap">
      <Button
        variant="ghost"
        size="sm"
        onClick={p.onBack}
        className="gap-1 text-muted-foreground hover:text-foreground"
      >
        {p.closes ? (
          <>
            <X className="h-4 w-4" />
            סגירה
          </>
        ) : (
          <>
            <ArrowRight className="h-4 w-4" />
            אוטומציות
          </>
        )}
      </Button>
      <div className="w-px h-5 bg-border" />
      <Input
        value={p.name}
        onChange={(e) => p.onNameChange(e.target.value)}
        className="w-56 h-8 text-sm font-semibold"
        placeholder="שם האוטומציה"
        disabled={p.readOnly}
      />
      <div className="flex items-center gap-2">
        <Switch
          checked={p.active}
          disabled={p.readOnly}
          onCheckedChange={(v) => editable && p.onToggleActive(v)}
        />
        <Label className="text-xs">{p.active ? "פעיל" : "מושהה"}</Label>
        <EntryCount automationId={p.automationId} />
      </div>

      <div className="flex-1" />

      {editable && (
        <Button
          variant="outline"
          size="sm"
          onClick={p.onAddTrigger}
          title="אותן פעולות ירוצו גם מהטריגר הזה, בלי אוטומציה נפרדת"
        >
          <Zap className="h-4 w-4 ml-1 text-amber-500" />+ טריגר
        </Button>
      )}
      {editable && <AddStepMenu onAdd={p.onAddStep} />}
      {editable && p.inserting && (
        <AddStepMenu onAdd={p.onInsert} label="הוסף באמצע" />
      )}
      {editable && p.inserting && (
        <Button
          variant="ghost"
          size="sm"
          onClick={p.onCancelInsert}
          className="text-xs text-muted-foreground"
        >
          ביטול
        </Button>
      )}
      {editable && p.hasManualTrigger && (
        <Button variant="outline" size="sm" onClick={p.onManualTrigger}>
          <MessageSquare className="h-4 w-4 ml-1" />
          הפעל ידנית
        </Button>
      )}
      {editable && (
        <LeadRunButtons automationId={p.automationId} automationName={p.name} />
      )}
      <Button variant="outline" size="sm" onClick={p.onHistory}>
        <History className="h-4 w-4 ml-1" />
        היסטוריה
      </Button>
      {editable && (
        <Button size="sm" onClick={p.onSave} disabled={p.saving}>
          <Save className="h-4 w-4 ml-1" />
          {p.saving ? "שומר..." : "שמור"}
        </Button>
      )}
    </div>
  );
}
