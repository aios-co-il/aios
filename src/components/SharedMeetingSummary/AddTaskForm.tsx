import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface AddTaskFormProps {
  pending: boolean;
  onAdd: (task: {
    title: string;
    owner: string | null;
    due_date: string | null;
  }) => void;
}

/** Title, optional owner and due date; clears itself after a send. */
export function AddTaskForm({ pending, onAdd }: AddTaskFormProps) {
  const [title, setTitle] = useState("");
  const [owner, setOwner] = useState("");
  const [dueDate, setDueDate] = useState("");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim()) {
      return;
    }
    onAdd({
      title: title.trim(),
      owner: owner.trim() || null,
      due_date: dueDate || null,
    });
    setTitle("");
    setOwner("");
    setDueDate("");
  }

  return (
    <form onSubmit={submit} className="space-y-2 rounded-lg border p-3">
      <Input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="משימה חדשה..."
        maxLength={300}
        aria-label="משימה חדשה"
      />
      <div className="flex flex-wrap gap-2">
        <Input
          value={owner}
          onChange={(e) => setOwner(e.target.value)}
          placeholder="אחראי (לא חובה)"
          maxLength={120}
          aria-label="אחראי"
          className="basis-full sm:flex-1 sm:basis-0"
        />
        <Input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          aria-label="תאריך יעד"
          className="w-40"
        />
        <Button type="submit" disabled={pending || !title.trim()}>
          <Plus className="ml-1 h-4 w-4" />
          הוסף
        </Button>
      </div>
    </form>
  );
}
