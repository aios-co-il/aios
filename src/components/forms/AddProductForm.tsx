import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { ProductFields } from "./products/ProductFields";
import {
  type ProductFormValues,
  productFormSchema,
} from "./products/productSchema";
import { useOwnedAgencies } from "./products/useOwnedAgencies";

interface AddProductFormProps {
  onSuccess: () => void;
}

/** Creates a product in the current tenant. */
export default function AddProductForm({ onSuccess }: AddProductFormProps) {
  const queryClient = useQueryClient();
  const { tenantId } = useCurrentTenant();

  const { data: agencies } = useOwnedAgencies(tenantId);

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      name: "",
      description: "",
      price: "",
      active: true,
      agency_id: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (values: ProductFormValues) => {
      if (!tenantId) {
        throw new Error("לא נמצא tenant_id");
      }

      const { error } = await supabase.from("products").insert({
        name: values.name,
        description: values.description || null,
        price: parseFloat(values.price),
        active: values.active,
        tenant_id: tenantId,
        agency_id: values.agency_id || null,
      });

      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products", tenantId] });
      toast.success("המוצר נוצר בהצלחה");
      form.reset();
      onSuccess();
    },
    onError: (error) => {
      toast.error("שגיאה ביצירת המוצר");
      console.error(error);
    },
  });

  /** Saves the form values. */
  function onSubmit(values: ProductFormValues) {
    createMutation.mutate(values);
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <ProductFields form={form} agencies={agencies} />

        <div className="flex gap-3 justify-end">
          <Button type="button" variant="outline" onClick={onSuccess}>
            ביטול
          </Button>
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? "שומר..." : "שמור מוצר"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
