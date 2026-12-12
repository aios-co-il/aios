import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Plus } from "lucide-react";
import { useSupervisorCandidates } from "../agentReadQueries";
import { useAddSupervisorChild } from "./useSupervisorLinks";

/** Pick a tenant agent and an optional routing hint, and link it as a child. */
export function AddChildCard({
  agentId,
  tenantId,
}: {
  agentId: string;
  tenantId: string | null;
}) {
  const [childId, setChildId] = useState("");
  const [hint, setHint] = useState("");
  const { data: allAgents } = useSupervisorCandidates(agentId, tenantId);
  const addChild = useAddSupervisorChild(agentId, tenantId, () => {
    setChildId("");
    setHint("");
  });

  return (
    <Card className="p-4 space-y-3">
      <div className="font-medium">הוסף סוכן-בן</div>
      <div className="flex gap-2">
        <Select value={childId} onValueChange={setChildId}>
          <SelectTrigger className="flex-1">
            <SelectValue placeholder="בחר סוכן" />
          </SelectTrigger>
          <SelectContent>
            {(allAgents ?? []).map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          placeholder="רמז ניתוב (אופציונלי)"
          value={hint}
          onChange={(e) => setHint(e.target.value)}
          className="flex-1"
        />
        <Button onClick={() => addChild.mutate({ childId, hint })}>
          <Plus className="h-4 w-4 me-1" />
          הוסף
        </Button>
      </div>
    </Card>
  );
}
