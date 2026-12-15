import { CheckCircle, XCircle, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { ACTION_ICONS, ACTION_LABELS } from "./actionDisplay";
import { AgentStepDetails } from "./AgentStepDetails";
import type { FlowStepResult } from "./types";

const WHATSAPP_STEPS = [
  "send_whatsapp",
  "send_greenapi_message",
  "send_meta_whatsapp_message",
];

/** One flow step's result: icon, label, agent details or send status. */
export function FlowStepCard({ step }: { step: FlowStepResult }) {
  const StepIcon = ACTION_ICONS[step.action_type] || Zap;
  const stepLabel = ACTION_LABELS[step.action_type] || step.action_type;
  const isAgent = step.action_type === "agent";
  return (
    <div
      className={cn(
        "rounded-md border p-2 text-xs",
        step.success
          ? "border-green-200 bg-green-50/50 dark:bg-green-950/20 dark:border-green-900"
          : "border-destructive/30 bg-destructive/5",
      )}
    >
      <div className="flex items-center gap-1.5">
        {step.success ? (
          <CheckCircle className="h-3.5 w-3.5 text-green-600 shrink-0" />
        ) : (
          <XCircle className="h-3.5 w-3.5 text-destructive shrink-0" />
        )}
        <StepIcon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        <span className="font-medium">{stepLabel}</span>
      </div>
      {isAgent && <AgentStepDetails step={step} />}
      {WHATSAPP_STEPS.includes(step.action_type) && step.response && (
        <div className="mt-1 text-[10px] text-muted-foreground">
          {step.response.subscriber_id && (
            <span>Subscriber: {step.response.subscriber_id}</span>
          )}
          {step.response.message_sent !== undefined && (
            <span className="mr-2">
              {step.response.message_sent ? "✅ נשלח" : "❌ לא נשלח"}
            </span>
          )}
        </div>
      )}
      {!isAgent && step.error && (
        <p className="mt-1 text-[10px] text-destructive">{step.error}</p>
      )}
    </div>
  );
}
