import { cn } from "@/lib/utils";

/** The look of a picker chip, highlighted once it holds a value. */
export function chipClass(active?: boolean) {
  return cn(
    "h-8 gap-1 text-xs min-w-0",
    active && "border-primary/40 bg-primary/5",
  );
}
