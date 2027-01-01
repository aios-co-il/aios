import { useState } from "react";
import { History } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ProjectThreadMessages } from "./ProjectThreadMessages";

/** Opens everything the user and their project said, on WhatsApp, in the app, on calls and in Claude. */
export function ProjectThreadButton({
  route,
}: {
  route: { id: string; label: string };
}) {
  const [open, setOpen] = useState(false);
  const title = `כל השיחה עם ${route.label}`;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        aria-label={title}
        title={title}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--cc-line)] text-[var(--cc-accent)]"
      >
        <History className="h-4 w-4" />
      </SheetTrigger>
      <SheetContent
        side="left"
        dir="rtl"
        className="flex w-full flex-col gap-3 p-4 font-heebo sm:max-w-lg"
      >
        <SheetHeader className="ps-8 text-right sm:text-right">
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>
            וואטסאפ, האפליקציה, שיחות קוליות וקלוד, לפי הזמן. רק לך.
          </SheetDescription>
        </SheetHeader>
        {open && (
          <ProjectThreadMessages routeId={route.id} label={route.label} />
        )}
      </SheetContent>
    </Sheet>
  );
}
