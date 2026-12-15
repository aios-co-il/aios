import { useState } from "react";
import { ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  FormControl,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  TeamMemberGroup,
  type TeamMember,
} from "./team-member/TeamMemberGroup";

interface AddTaskTeamMemberSelectorProps {
  field: { value?: string; onChange: (value: string) => void };
  form: {
    getValues: (name: "sales_person_id") => string | undefined;
    setValue: (name: "sales_person_id", value: string) => void;
  };
  visibleCampaigners?: Array<TeamMember>;
  salesPeople?: Array<TeamMember>;
  disabled: boolean;
  campaignerLabel: string;
  salesPersonLabel: string;
}

export function AddTaskTeamMemberSelector({
  field,
  form,
  visibleCampaigners,
  salesPeople,
  disabled,
  campaignerLabel,
  salesPersonLabel,
}: AddTaskTeamMemberSelectorProps) {
  const [teamMemberPopoverOpen, setTeamMemberPopoverOpen] = useState(false);

  // Combine campaigners and sales people into one list
  const allTeamMembers = [
    ...(visibleCampaigners?.map((c) => ({
      id: c.id,
      prefixedId: `campaigner:${c.id}`,
      name: c.full_name,
      type: "campaigner" as const,
    })) || []),
    ...(salesPeople?.map((s) => ({
      id: s.id,
      prefixedId: `sales:${s.id}`,
      name: s.full_name,
      type: "sales" as const,
    })) || []),
  ];

  // Find selected member
  const selectedMember = allTeamMembers.find(
    (m) =>
      (m.type === "campaigner" && m.id === field.value) ||
      (m.type === "sales" && m.id === form.getValues("sales_person_id")),
  );

  return (
    <FormItem className="flex flex-col">
      <FormLabel>איש צוות אחראי</FormLabel>
      <Popover
        open={teamMemberPopoverOpen}
        onOpenChange={setTeamMemberPopoverOpen}
      >
        <PopoverTrigger asChild>
          <FormControl>
            <Button
              variant="outline"
              role="combobox"
              className={cn(
                "w-full justify-between",
                !selectedMember && "text-muted-foreground",
              )}
              disabled={disabled}
            >
              <span className="text-right flex-1">
                {selectedMember ? selectedMember.name : "בחר איש צוות"}
              </span>
              <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </FormControl>
        </PopoverTrigger>
        <PopoverContent
          className="w-[300px] p-0 bg-background"
          align="end"
          dir="rtl"
        >
          <Command>
            <CommandInput placeholder="חפש איש צוות..." />
            <CommandList>
              <CommandEmpty>לא נמצאו אנשי צוות</CommandEmpty>
              {visibleCampaigners && visibleCampaigners.length > 0 && (
                <TeamMemberGroup
                  heading={campaignerLabel}
                  keyPrefix="campaigner"
                  members={visibleCampaigners}
                  isChecked={(id) => field.value === id}
                  onPick={(id) => {
                    field.onChange(id);
                    form.setValue("sales_person_id", "");
                    setTeamMemberPopoverOpen(false);
                  }}
                />
              )}
              {salesPeople && salesPeople.length > 0 && (
                <TeamMemberGroup
                  heading={salesPersonLabel}
                  keyPrefix="sales"
                  members={salesPeople}
                  isChecked={(id) => form.getValues("sales_person_id") === id}
                  onPick={(id) => {
                    field.onChange("");
                    form.setValue("sales_person_id", id);
                    setTeamMemberPopoverOpen(false);
                  }}
                />
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <FormMessage />
    </FormItem>
  );
}
