import { useState } from "react";
import { Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { AddTenantForm } from "@/components/forms/AddTenantForm";

/** The super admin's "add organization" button and its dialog. */
export function AddTenantDialog() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full sm:w-auto">
          <Building2 className="h-4 w-4 ml-2" />
          הוסף ארגון
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>הוסף ארגון חדש</DialogTitle>
          <DialogDescription>
            צור ארגון חדש במערכת. יהיה צורך ליצור משתמשים עבורו בנפרד.
          </DialogDescription>
        </DialogHeader>
        <AddTenantForm asDialog={false} onSuccess={() => setIsOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
