import { useEffect } from "react";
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
} from "@/components/ui/dialog";
import { Form } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { useTerminology } from "@/hooks/useTerminology";
import { AgencyFormFields } from "./agency/AgencyFormFields";
import {
  agencyFormSchema,
  agencyFormValues,
  agencyRowFromForm,
  type AgencyFormValues,
} from "./agency/agencyForm";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";

interface EditAgencyDialogProps {
  agency: {
    id: string;
    name: string;
    contact_name?: string | null;
    phone?: string | null;
    email?: string | null;
    folder_link?: string | null;
    start_date?: string | null;
    notes?: string | null;
  };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditAgencyDialog({
  agency,
  open,
  onOpenChange,
}: EditAgencyDialogProps) {
  const queryClient = useQueryClient();
  const { t } = useTerminology();
  const { tenantId } = useCurrentTenant();

  const form = useForm<AgencyFormValues>({
    resolver: zodResolver(agencyFormSchema),
    defaultValues: agencyFormValues(agency),
  });

  useEffect(() => {
    if (open) {
      form.reset(agencyFormValues(agency));
    }
  }, [open, agency, form]);

  const mutation = useMutation({
    mutationFn: async (values: AgencyFormValues) => {
      const { error } = await supabase
        .from("agencies")
        .update(agencyRowFromForm(values))
        .eq("id", agency.id);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      toast.success(`${t("agency")} עודכנה בהצלחה`);
      queryClient.invalidateQueries({ queryKey: ["agencies-list", tenantId] });
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error(`שגיאה בעדכון ${t("agency")}: ` + error.message);
    },
  });

  const onSubmit = (values: AgencyFormValues) => {
    mutation.mutate(values);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir="rtl"
        className="max-w-2xl max-h-[90vh] overflow-y-auto"
      >
        <DialogHeader>
          <DialogTitle>ערוך {t("agency")}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <AgencyFormFields form={form} />

            <Button
              type="submit"
              className="w-full"
              disabled={mutation.isPending}
            >
              {mutation.isPending ? "מעדכן..." : "עדכן סוכנות"}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
