import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCreateSubAgent } from "./useSubAgents";

/** "New agent" button that opens a name + talent form. */
export function NewSubAgentForm({
  tenantId,
  onNavigate,
}: {
  tenantId: string | null;
  onNavigate: (path: string) => void;
}) {
  const [name, setName] = useState("");
  const [talent, setTalent] = useState("");
  const [creating, setCreating] = useState(false);
  const create = useCreateSubAgent(tenantId, (id) => {
    setName("");
    setTalent("");
    setCreating(false);
    onNavigate(`settings/agents/${id}`);
  });

  if (!creating) {
    return (
      <Button size="sm" variant="outline" onClick={() => setCreating(true)}>
        <Plus className="h-4 w-4" /> סוכן חדש
      </Button>
    );
  }
  return (
    <div className="space-y-2 rounded-lg border p-3">
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="שם הסוכן"
      />
      <Input
        value={talent}
        onChange={(e) => setTalent(e.target.value)}
        placeholder="מה הוא עושה? (למשל: קופירייטר מודעות)"
      />
      <div className="flex gap-2">
        <Button
          size="sm"
          onClick={() => create.mutate({ name, talent })}
          disabled={!name.trim() || create.isPending}
        >
          צור סוכן
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setCreating(false)}>
          ביטול
        </Button>
      </div>
    </div>
  );
}
