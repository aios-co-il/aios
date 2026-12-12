import { useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { SalesPersonFormValues } from "./salesPersonForm";

/** An agency the sales person can belong to. */
export type SalesPersonAgencyOption = { id: string; name: string };

/** The searchable agency picker of the sales person form. */
export function SalesPersonAgencyField({
  form,
  agencies,
}: {
  form: UseFormReturn<SalesPersonFormValues>;
  agencies: Array<SalesPersonAgencyOption> | undefined;
}) {
  const [agencyPopoverOpen, setAgencyPopoverOpen] = useState(false);

  return (
    <FormField
      control={form.control}
      name="agency_id"
      render={({ field }) => (
        <FormItem>
          <FormLabel>סוכנות *</FormLabel>
          <Popover open={agencyPopoverOpen} onOpenChange={setAgencyPopoverOpen}>
            <PopoverTrigger asChild>
              <FormControl>
                <Button
                  variant="outline"
                  role="combobox"
                  className={cn(
                    "w-full justify-between h-10",
                    !field.value && "text-muted-foreground",
                  )}
                >
                  <span className="text-right flex-1">
                    {field.value
                      ? agencies?.find((a) => a.id === field.value)?.name
                      : "בחר סוכנות"}
                  </span>
                  <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </FormControl>
            </PopoverTrigger>
            <PopoverContent
              className="w-full p-0 bg-background"
              align="end"
              dir="rtl"
            >
              <Command>
                <CommandInput placeholder="חפש סוכנות..." />
                <CommandList>
                  <CommandEmpty>לא נמצאו סוכנויות</CommandEmpty>
                  <CommandGroup>
                    {agencies?.map((agency) => (
                      <CommandItem
                        key={agency.id}
                        value={agency.name}
                        onSelect={() => {
                          field.onChange(agency.id);
                          setAgencyPopoverOpen(false);
                        }}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4",
                            field.value === agency.id
                              ? "opacity-100"
                              : "opacity-0",
                          )}
                        />
                        {agency.name}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
