import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Link2, Loader2 } from "lucide-react";
import { ClientPicker } from "./link-client/ClientPicker";
import { useLinkableClients } from "./link-client/useLinkableClients";
import { useLinkTableMutation } from "./link-client/useLinkTableMutation";

interface LinkTableToClientDialogProps {
  tableId: string;
  tenantId: string;
  currentClientId: string | null;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/** Links a CRM table to one of the tenant's (or a shared agency's) clients. */
export function LinkTableToClientDialog({
  tableId,
  tenantId,
  currentClientId,
  trigger,
  open: controlledOpen,
  onOpenChange,
}: LinkTableToClientDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = onOpenChange || setInternalOpen;

  const [selectedClientId, setSelectedClientId] = useState<string>(
    currentClientId || "",
  );
  const [search, setSearch] = useState("");

  const { data: clients = [], isLoading } = useLinkableClients(tenantId, open);
  const filteredClients = clients.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase()),
  );

  const linkMutation = useLinkTableMutation({
    tableId,
    tenantId,
    currentClientId,
    onDone: () => setOpen(false),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger}
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="h-5 w-5" />
            שיוך טבלה ללקוח
          </DialogTitle>
          <DialogDescription>
            בחר את הלקוח שאליו ברצונך לשייך את הטבלה. הנתונים יופיעו בדשבורד של
            אותו לקוח.
          </DialogDescription>
        </DialogHeader>

        <ClientPicker
          search={search}
          onSearch={setSearch}
          clients={filteredClients}
          isLoading={isLoading}
          value={selectedClientId}
          onChange={setSelectedClientId}
        />

        <DialogFooter className="gap-2 sm:gap-2">
          {currentClientId && (
            <Button
              variant="outline"
              onClick={() => linkMutation.mutate(null)}
              disabled={linkMutation.isPending}
            >
              בטל שיוך
            </Button>
          )}
          <Button variant="outline" onClick={() => setOpen(false)}>
            ביטול
          </Button>
          <Button
            onClick={() => linkMutation.mutate(selectedClientId)}
            disabled={!selectedClientId || linkMutation.isPending}
          >
            {linkMutation.isPending && (
              <Loader2 className="ml-2 h-4 w-4 animate-spin" />
            )}
            שייך ללקוח
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
