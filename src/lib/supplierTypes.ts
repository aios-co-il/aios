import { Constants, type Database } from "@/integrations/supabase/types";

export type SupplierType = Database["public"]["Enums"]["supplier_type"];

/** Every supplier category, in the database's order. */
export const SUPPLIER_TYPES = Constants.public.Enums.supplier_type;

/** The Hebrew name of each supplier category. */
export const SUPPLIER_TYPE_LABELS: Record<SupplierType, string> = {
  campaigner: "קמפיינר",
  media: "מדיה",
  design: "עיצוב",
  creative: "קריאייטיב",
  dev: "פיתוח",
  software: "תוכנה ושרתים",
  advertising: "פרסום",
  other: "אחר",
};
