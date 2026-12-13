import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import type { Client } from "./types";

type NewTrackingCodeDialogProps = {
  availableClients: Array<Client>;
  onCreateConfig: (data: { clientId: string; domain: string }) => void;
  isCreating: boolean;
};

/** Button and dialog that create a tracking code for a client without one. */
export function NewTrackingCodeDialog({
  availableClients,
  onCreateConfig,
  isCreating,
}: NewTrackingCodeDialogProps) {
  const [selectedClient, setSelectedClient] = useState("");
  const [newDomain, setNewDomain] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);

  /** Hands the choice to the page, then closes and clears the dialog. */
  function handleCreate() {
    if (!selectedClient) {
      toast.error("נא לבחור לקוח");
      return;
    }
    onCreateConfig({ clientId: selectedClient, domain: newDomain });
    setDialogOpen(false);
    setSelectedClient("");
    setNewDomain("");
  }

  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      <DialogTrigger asChild>
        <Button disabled={availableClients.length === 0}>
          <Plus className="h-4 w-4 ml-2" />
          קוד מעקב חדש
        </Button>
      </DialogTrigger>
      <DialogContent dir="rtl">
        <DialogHeader>
          <DialogTitle>יצירת קוד מעקב חדש</DialogTitle>
          <DialogDescription>
            בחר לקוח והזן את הדומיין של האתר שלו
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label>לקוח</Label>
            <Select value={selectedClient} onValueChange={setSelectedClient}>
              <SelectTrigger>
                <SelectValue placeholder="בחר לקוח" />
              </SelectTrigger>
              <SelectContent>
                {availableClients.map((client) => (
                  <SelectItem key={client.id} value={client.id}>
                    {client.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>דומיין האתר (אופציונלי)</Label>
            <Input
              placeholder="example.com"
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              dir="ltr"
            />
          </div>
          <Button
            className="w-full"
            onClick={handleCreate}
            disabled={!selectedClient || isCreating}
          >
            {isCreating ? "יוצר..." : "צור קוד מעקב"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
