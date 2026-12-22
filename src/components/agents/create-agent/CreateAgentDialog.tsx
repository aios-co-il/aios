import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AGENT_TEMPLATES, type AgentTemplate } from "./agentTemplates";
import { useCreateAgent } from "./useCreateAgent";

const BLANK = AGENT_TEMPLATES[0];

interface CreateAgentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (agentId: string) => void;
}

/** Creates an agent, empty or from a ready template. */
export function CreateAgentDialog({
  open,
  onOpenChange,
  onCreated,
}: CreateAgentDialogProps) {
  const [template, setTemplate] = useState(BLANK);
  const [name, setName] = useState("");
  const [talent, setTalent] = useState("");

  /** Starts the form over from a template; its name and talent stay editable. */
  function startFrom(next: AgentTemplate) {
    setTemplate(next);
    setName(next.name);
    setTalent(next.talent);
  }

  const create = useCreateAgent((agentId) => {
    startFrom(BLANK);
    onOpenChange(false);
    onCreated(agentId);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl">
        <DialogHeader>
          <DialogTitle>סוכן חדש</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <div className="flex gap-2">
              {AGENT_TEMPLATES.map((option) => (
                <Button
                  key={option.key}
                  variant={option.key === template.key ? "default" : "outline"}
                  aria-pressed={option.key === template.key}
                  size="sm"
                  onClick={() => startFrom(option)}
                >
                  {option.label}
                </Button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{template.hint}</p>
          </div>
          <div>
            <Label htmlFor="new-agent-name">שם</Label>
            <Input
              id="new-agent-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="לדוגמה: סוכן מכירות"
            />
          </div>
          <div>
            <Label htmlFor="new-agent-talent">טלנט / מומחיות</Label>
            <Input
              id="new-agent-talent"
              value={talent}
              onChange={(e) => setTalent(e.target.value)}
              placeholder="מה הסוכן עושה?"
            />
          </div>
          <Button
            onClick={() => create.mutate({ name, talent, template })}
            disabled={!name || create.isPending}
            className="w-full"
          >
            {create.isPending ? "יוצר..." : "צור סוכן"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
