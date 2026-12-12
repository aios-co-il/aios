import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { Plus } from "lucide-react";
import { useAgency } from "@/contexts/AgencyContext";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { SalesPersonFormFields } from "./sales-person/SalesPersonFormFields";
import {
  salesPersonFormSchema,
  type SalesPersonFormValues,
} from "./sales-person/salesPersonForm";

export function AddSalesPersonForm() {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { selectedAgency } = useAgency();
  const { tenantId } = useCurrentTenant();

  const form = useForm<SalesPersonFormValues>({
    resolver: zodResolver(salesPersonFormSchema),
    defaultValues: {
      full_name: "",
      email: "",
      phone: "",
      active: true,
      agency_id:
        selectedAgency && selectedAgency !== "all" ? selectedAgency : "",
      notes: "",
      folder_link: "",
    },
  });

  const { data: agencies } = useQuery({
    queryKey: ["agencies", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }

      // Get owned agencies
      const { data: ownedAgencies, error: ownedError } = await supabase
        .from("agencies")
        .select("*")
        .eq("tenant_id", tenantId)
        .order("name");

      if (ownedError) {
        throw ownedError;
      }

      // Get shared agencies via agency_tenant_access
      const { data: sharedAccess, error: sharedError } = await supabase
        .from("agency_tenant_access")
        .select(
          `
          agency_id,
          agencies (
            id,
            name,
            status,
            contact_name,
            phone,
            email,
            start_date,
            notes,
            created_at,
            tenant_id
          )
        `,
        )
        .eq("accessing_tenant_id", tenantId);

      if (sharedError) {
        throw sharedError;
      }

      // Extract shared agencies
      const shared = (sharedAccess || [])
        .map((s) => s.agencies)
        .filter(Boolean);

      // Combine and remove duplicates
      const combined = [...(ownedAgencies || []), ...shared];
      const uniqueMap = new Map();
      combined.forEach((agency) => {
        if (agency && agency.id && !uniqueMap.has(agency.id)) {
          uniqueMap.set(agency.id, agency);
        }
      });

      return Array.from(uniqueMap.values()).sort((a: any, b: any) =>
        a.name.localeCompare(b.name, "he"),
      );
    },
    enabled: !!tenantId,
  });

  const createMutation = useMutation({
    mutationFn: async (values: SalesPersonFormValues) => {
      if (!tenantId) {
        throw new Error("לא נמצא tenant_id");
      }

      const submitData: any = {
        full_name: values.full_name,
        email: values.email || null,
        phone: values.phone || null,
        active: values.active,
        agency_id: values.agency_id,
        notes: values.notes || null,
        folder_link: values.folder_link || null,
        tenant_id: tenantId,
      };

      const { data, error } = await supabase
        .from("sales_people")
        .insert([submitData])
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
        title: "איש מכירות נוסף בהצלחה",
      });
      setOpen(false);
      form.reset();
    },
    onError: (error: any) => {
      toast({
        title: "שגיאה בהוספת איש מכירות",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  function onSubmit(values: SalesPersonFormValues) {
    createMutation.mutate(values);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="ml-2 h-4 w-4" />
          הוסף איש מכירות
        </Button>
      </DialogTrigger>
      <DialogContent dir="rtl" className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>הוסף איש מכירות חדש</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <SalesPersonFormFields form={form} agencies={agencies} />

            <Button
              type="submit"
              disabled={createMutation.isPending}
              className="w-full"
            >
              {createMutation.isPending ? "מוסיף..." : "הוסף איש מכירות"}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
