import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Form } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { Pencil } from "lucide-react";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { SalesPersonFormFields } from "./sales-person/SalesPersonFormFields";
import {
  salesPersonFormSchema,
  type SalesPersonFormValues,
} from "./sales-person/salesPersonForm";
import { useAgencies } from "@/hooks/useEntityLists";

interface EditSalesPersonDialogProps {
  salesPerson: any;
}

export function EditSalesPersonDialog({
  salesPerson,
}: EditSalesPersonDialogProps) {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { tenantId } = useCurrentTenant();

  const form = useForm<SalesPersonFormValues>({
    resolver: zodResolver(salesPersonFormSchema),
    defaultValues: {
      full_name: salesPerson.full_name || "",
      email: salesPerson.email || "",
      phone: salesPerson.phone || "",
      active: salesPerson.active ?? true,
      agency_id: salesPerson.agency_id || "",
      notes: salesPerson.notes || "",
      folder_link: salesPerson.folder_link || "",
    },
  });

  const { data: agencies } = useAgencies();

  const updateMutation = useMutation({
    mutationFn: async (values: SalesPersonFormValues) => {
      const { data, error } = await supabase
        .from("sales_people")
        .update(values)
        .eq("id", salesPerson.id)
        .select()
        .single();

      if (error) {
        throw error;
      }
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sales-people", tenantId] });
      toast({
        title: "איש מכירות עודכן בהצלחה",
      });
      setOpen(false);
    },
    onError: (error: any) => {
      toast({
        title: "שגיאה בעדכון איש מכירות",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  function onSubmit(values: SalesPersonFormValues) {
    updateMutation.mutate(values);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="flex-1">
          <Pencil className="h-4 w-4 ml-2" />
          ערוך
        </Button>
      </DialogTrigger>
      <DialogContent dir="rtl" className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>ערוך איש מכירות</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <SalesPersonFormFields form={form} agencies={agencies} />

            <Button
              type="submit"
              disabled={updateMutation.isPending}
              className="w-full"
            >
              {updateMutation.isPending ? "מעדכן..." : "עדכן איש מכירות"}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
