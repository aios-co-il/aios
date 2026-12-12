import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Form } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useTerminology } from "@/hooks/useTerminology";
import { AgencyFormFields } from "./agency/AgencyFormFields";
import {
  agencyFormSchema,
  agencyFormValues,
  agencyRowFromForm,
  type AgencyFormValues,
} from "./agency/agencyForm";

export function AddAgencyForm() {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const { tenantId } = useCurrentTenant();
  const { t } = useTerminology();

  const form = useForm<AgencyFormValues>({
    resolver: zodResolver(agencyFormSchema),
    defaultValues: agencyFormValues(),
  });

  const mutation = useMutation({
    mutationFn: async (values: AgencyFormValues) => {
      if (!tenantId) {
        throw new Error("לא נמצא tenant_id");
      }
      const { error } = await supabase
        .from("agencies")
        .insert({ ...agencyRowFromForm(values), tenant_id: tenantId });
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      toast.success(`${t("agency")} נוספה בהצלחה`);
      queryClient.invalidateQueries({ queryKey: ["agencies", tenantId] });
      form.reset();
      setOpen(false);
    },
    onError: (error) => {
      toast.error(`שגיאה בהוספת ${t("agency")}: ` + error.message);
    },
  });

  const onSubmit = (values: AgencyFormValues) => {
    mutation.mutate(values);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="ml-2 h-4 w-4" />
          הוסף {t("agency")}
        </Button>
      </DialogTrigger>
      <DialogContent
        dir="rtl"
        className="max-w-2xl max-h-[90vh] overflow-y-auto"
      >
        <DialogHeader>
          <DialogTitle>הוסף {t("agency")} חדשה</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <AgencyFormFields form={form} />

            <Button
              type="submit"
              className="w-full"
              disabled={mutation.isPending}
            >
              {mutation.isPending ? "מוסיף..." : "הוסף סוכנות"}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
