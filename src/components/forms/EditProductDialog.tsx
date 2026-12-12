import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Form } from "@/components/ui/form";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ProductFields } from "./products/ProductFields";
import {
  type ProductFormValues,
  productFormSchema,
} from "./products/productSchema";
import { useOwnedAgencies } from "./products/useOwnedAgencies";

interface Product {
  id: string;
  name: string;
  description: string | null;
  price: number;
  active: boolean;
  agency_id?: string | null;
}

interface EditProductDialogProps {
  product: Product;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Edits one product in a dialog. */
export default function EditProductDialog({
  product,
  open,
  onOpenChange,
}: EditProductDialogProps) {
  const queryClient = useQueryClient();

  // Fetch tenant ID
  const { data: tenantId } = useQuery({
    queryKey: ["user-tenant-id"],
    queryFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return null;
      }

      const { data } = await supabase
        .from("tenant_users")
        .select("tenant_id")
        .eq("user_id", user.id)
        .maybeSingle();

      return data?.tenant_id || null;
    },
  });

  const { data: agencies } = useOwnedAgencies(tenantId);

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      name: product.name,
      description: product.description || "",
      price: product.price.toString(),
      active: product.active,
      agency_id: product.agency_id || "",
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (values: ProductFormValues) => {
      const { error } = await supabase
        .from("products")
        .update({
          name: values.name,
          description: values.description || null,
          price: parseFloat(values.price),
          active: values.active,
          agency_id: values.agency_id || null,
        })
        .eq("id", product.id);

      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products", tenantId] });
      toast.success("המוצר עודכן בהצלחה");
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error("שגיאה בעדכון המוצר");
      console.error(error);
    },
  });

  /** Saves the form values. */
  function onSubmit(values: ProductFormValues) {
    updateMutation.mutate(values);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>עריכת מוצר</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <ProductFields form={form} agencies={agencies} />

            <div className="flex gap-3 justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                ביטול
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? "שומר..." : "שמור שינויים"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
