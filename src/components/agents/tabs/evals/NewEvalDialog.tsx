import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useCreateEval } from "./useCreateEval";

const SAMPLE_DATASET =
  '[\n  {"input":"מה הסטטוס של לקוח X?","expected":"…"}\n]';

/** The "new eval" button and its form: a name and a JSON dataset. */
export function NewEvalDialog({
  agentId,
  tenantId,
}: {
  agentId: string;
  tenantId: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [datasetStr, setDatasetStr] = useState(SAMPLE_DATASET);
  const createEval = useCreateEval(
    agentId,
    tenantId,
    { name, datasetStr },
    () => {
      setOpen(false);
      setName("");
    },
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="h-4 w-4 me-1" />
          Eval חדש
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>צור Eval</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>שם</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="לדוגמה: זיהוי לקוחות בסיכון"
            />
          </div>
          <div>
            <Label>Dataset (JSON array של {`{input, expected}`})</Label>
            <Textarea
              value={datasetStr}
              onChange={(e) => setDatasetStr(e.target.value)}
              rows={12}
              dir="ltr"
              className="font-mono text-xs"
            />
          </div>
          <Button
            onClick={() => createEval.mutate()}
            disabled={!name || createEval.isPending}
            className="w-full"
          >
            צור
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
