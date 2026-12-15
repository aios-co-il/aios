import { isGoalPriority } from "./goalMeta";
import { useState } from "react";
import type { AgentGoal } from "@/hooks/useAgentGoals";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * The new-goal form. Its fields live in this component, which stays mounted
 * inside the Dialog, so they keep their values between openings.
 */
export function GoalDialog({
  onSubmit,
  submitting,
}: {
  onSubmit: (input: Partial<AgentGoal>) => Promise<void>;
  submitting: boolean;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<"high" | "medium" | "low">("medium");
  const [targetDate, setTargetDate] = useState("");

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>מטרה חדשה</DialogTitle>
      </DialogHeader>
      <div className="space-y-3">
        <div>
          <Label>כותרת</Label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="מה הסוכן צריך להשיג?"
          />
        </div>
        <div>
          <Label>תיאור</Label>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>עדיפות</Label>
            <Select
              value={priority}
              onValueChange={(value) => {
                if (isGoalPriority(value)) {
                  setPriority(value);
                }
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="high">גבוהה</SelectItem>
                <SelectItem value="medium">בינונית</SelectItem>
                <SelectItem value="low">נמוכה</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>תאריך יעד</Label>
            <Input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
            />
          </div>
        </div>
        <Button
          onClick={() =>
            onSubmit({
              title,
              description,
              priority,
              target_date: targetDate || null,
            })
          }
          disabled={!title || submitting}
          className="w-full"
        >
          {submitting ? "יוצר..." : "צור מטרה"}
        </Button>
      </div>
    </DialogContent>
  );
}
