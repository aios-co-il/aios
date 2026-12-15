import type { ReactNode } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { GmailCategory } from "./gmailTypes";

/** A menu of the inbox categories; hidden when there are none. */
export function CategoryMenu({
  categories,
  trigger,
  onPick,
}: {
  categories: Array<GmailCategory>;
  trigger: ReactNode;
  onPick: (categoryId: string) => void;
}) {
  if (categories.length === 0) {
    return null;
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {categories.map((cat) => (
          <DropdownMenuItem key={cat.id} onClick={() => onPick(cat.id)}>
            <div
              className="w-3 h-3 rounded-full me-2"
              style={{ backgroundColor: cat.color }}
            />
            {cat.name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
