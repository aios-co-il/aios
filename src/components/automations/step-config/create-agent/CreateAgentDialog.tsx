import { Bot, Loader2, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { AI_ENGINES } from "../../agentStepOptions";
import { AgentProfileFields } from "./AgentProfileFields";
import { useCreateAgent } from "./useCreateAgent";

interface CreateAgentDialogProps {
  open: boolean;
  onClose: () => void;
  tenantId: string | undefined;
  onCreated: (agentId: string) => void;
}

/** Creates an AI agent for the org from an agent step: name, engine and profile. */
export function CreateAgentDialog({
  open,
  onClose,
  tenantId,
  onCreated,
}: CreateAgentDialogProps) {
  const { fields, setters, createMutation } = useCreateAgent(
    tenantId,
    onCreated,
  );

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-[500px]" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-right">
            <Bot className="h-5 w-5 text-orange-500" />
            יצירת סוכן AI חדש
          </DialogTitle>
          <DialogDescription className="text-right">
            הגדר את הסוכן עם שם, מנוע AI, אופי, נשמה וטלנט.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label className="text-right block">שם הסוכן *</Label>
            <Input
              value={fields.name}
              onChange={(e) => setters.setName(e.target.value)}
              placeholder="למשל: סוכן מכירות, סוכן תמיכה..."
              className="text-right"
            />
          </div>

          <div className="space-y-2">
            <Label className="text-right block">מנוע AI</Label>
            <Select value={fields.engine} onValueChange={setters.setEngine}>
              <SelectTrigger className="text-right">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AI_ENGINES.map((e) => (
                  <SelectItem key={e.value} value={e.value}>
                    {e.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <AgentProfileFields {...fields} {...setters} />
        </div>

        <DialogFooter className="flex-row-reverse sm:flex-row-reverse gap-2">
          <Button
            disabled={!fields.name.trim() || createMutation.isPending}
            onClick={() => createMutation.mutate()}
          >
            {createMutation.isPending ? (
              <Loader2 className="h-4 w-4 ml-2 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4 ml-2" />
            )}
            {createMutation.isPending ? "יוצר..." : "צור סוכן"}
          </Button>
          <Button variant="outline" onClick={onClose}>
            ביטול
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
