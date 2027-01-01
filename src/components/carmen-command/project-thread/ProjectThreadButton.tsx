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
import type { ThreadWith } from "./useProjectThread";

/** Opens everything the user said with a Claude, on WhatsApp, in the app, on calls and in Claude. */
export function ProjectThreadButton({
  talksTo,
  label,
}: {
  talksTo: ThreadWith;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const title = `כל השיחה עם ${label}`;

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
        {open && <ProjectThreadMessages talksTo={talksTo} label={label} />}
      </SheetContent>
    </Sheet>
  );
}
