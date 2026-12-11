import { PenLine, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Shown when no project is open: what the studio does and a new-project button. */
export function CopyEmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-600 text-white">
        <PenLine className="h-7 w-7" />
      </div>
      <h2 className="text-xl font-semibold">מחלקת קופי</h2>
      <p
        className="mt-2 max-w-sm text-sm text-muted-foreground [unicode-bidi:plaintext]"
        dir="rtl"
      >
        צרו פרויקט, צרו קונספטים, לחצו צור קופי על קונספט, והעבירו לקריאייטיב.
      </p>
      <Button className="mt-5 gap-2" onClick={onCreate}>
        <Plus className="h-4 w-4" />
        פרויקט חדש
      </Button>
    </div>
  );
}
