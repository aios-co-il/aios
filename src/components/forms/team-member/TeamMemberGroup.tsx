import { Check } from "lucide-react";
import { CommandGroup, CommandItem } from "@/components/ui/command";
import { cn } from "@/lib/utils";

/** A campaigner or sales person the task can be assigned to. */
export type TeamMember = { id: string; full_name: string };

interface TeamMemberGroupProps {
  heading: string;
  /** Prefixes each item's key, so the two groups' ids never collide. */
  keyPrefix: string;
  members: Array<TeamMember>;
  isChecked: (id: string) => boolean;
  onPick: (id: string) => void;
}

/** One kind of team member in the picker, the chosen one checked. */
export function TeamMemberGroup({
  heading,
  keyPrefix,
  members,
  isChecked,
  onPick,
}: TeamMemberGroupProps) {
  return (
    <CommandGroup heading={heading}>
      {members.map((member) => (
        <CommandItem
          key={`${keyPrefix}:${member.id}`}
          value={member.full_name}
          onSelect={() => onPick(member.id)}
        >
          <Check
            className={cn(
              "mr-2 h-4 w-4",
              isChecked(member.id) ? "opacity-100" : "opacity-0",
            )}
          />
          {member.full_name}
        </CommandItem>
      ))}
    </CommandGroup>
  );
}
