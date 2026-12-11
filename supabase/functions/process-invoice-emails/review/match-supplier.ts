import type { Supplier } from "./types.ts";

/** The supplier whose email is the sender's address. */
export function supplierByEmail(
  suppliers: Array<Supplier>,
  fromEmail: string,
): Supplier | null {
  return (
    suppliers.find((s) => s.email && s.email.toLowerCase() === fromEmail) ||
    null
  );
}

/** The supplier whose name contains, or is contained in, the name AI read from the invoice. */
export function supplierByName(
  suppliers: Array<Supplier>,
  supplierName: string,
): Supplier | null {
  const aiSupplierLower = supplierName.toLowerCase();
  return (
    suppliers.find(
      (s) =>
        s.name.toLowerCase().includes(aiSupplierLower) ||
        aiSupplierLower.includes(s.name.toLowerCase()),
    ) || null
  );
}
