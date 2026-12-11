import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import type { PublishingStudioState } from "./usePublishingStudio";

/** The dialog that connects a domain to the chosen Vercel project. */
export function DomainDialog({ studio }: { studio: PublishingStudioState }) {
  const {
    assignDomain,
    connectingDomain,
    domainDialogOpen,
    domainName,
    selectedProject,
    setDomainDialogOpen,
    setDomainName,
  } = studio;

  return (
    <Dialog open={domainDialogOpen} onOpenChange={setDomainDialogOpen}>
      <DialogContent dir="rtl" className="max-w-md">
        <DialogHeader>
          <DialogTitle>דומיין עבור {selectedProject?.name}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>שם הדומיין</Label>
            <Input
              dir="ltr"
              className="mt-1 text-left"
              value={domainName}
              onChange={(event) => setDomainName(event.target.value)}
              placeholder="example.com"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            המערכת תחבר את הדומיין ל־Vercel ותעדכן את ה־DNS ב־IONOS.
          </p>
          <Button
            className="w-full"
            onClick={assignDomain}
            disabled={connectingDomain || !domainName.trim()}
          >
            {connectingDomain && (
              <Loader2 className="ml-2 h-4 w-4 animate-spin" />
            )}
            שייך דומיין
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
