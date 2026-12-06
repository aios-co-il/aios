import { Constants, type Database } from "../_shared/database.types.ts";
import { KNOWN_VENDORS, SHARED_SENDER_DOMAINS } from "./known-vendors.ts";

export type SupplierType = Database["public"]["Enums"]["supplier_type"];

/** A supplier of the tenant, as matching reads it. */
export type Supplier = { id: string; name: string; email: string | null };

/** A supplier to create when nothing matches. */
export type NewSupplier = {
  name: string;
  type: SupplierType;
  email: string | null;
};

const OWN_TYPES = new Set<string>(Constants.public.Enums.supplier_type);

/** Who the invoice is from, as the message and the model see it. */
export type InvoiceParty = {
  fromEmail: string;
  fromName: string;
  extractedName: string | null;
  extractedCategory: string | null;
};

/**
 * The tenant's supplier for this invoice, or the supplier to create. Order:
 * a known vendor by its canonical name, then the sender's address, then the
 * name the model read, then the sender's display name.
 */
export function matchSupplier(
  suppliers: Array<Supplier>,
  party: InvoiceParty,
): { supplier: Supplier } | { create: NewSupplier } {
  const vendor = knownVendor(party);
  const candidates = [vendor?.name, party.extractedName, party.fromName].filter(
    (name): name is string => !!name?.trim(),
  );

  const byVendor = vendor ? findByName(suppliers, vendor.name) : null;
  const sharedSender = isSharedSender(party.fromEmail);
  const byEmail = sharedSender
    ? null
    : suppliers.find(
        (supplier) => supplier.email?.trim().toLowerCase() === party.fromEmail,
      );
  const byName = candidates
    .map((name) => findByName(suppliers, name))
    .find((supplier) => supplier);
  const found = byVendor ?? byEmail ?? byName;
  if (found) {
    return { supplier: found };
  }

  return {
    create: {
      name: candidates[0] ?? domainOf(party.fromEmail) ?? party.fromEmail,
      type: vendor?.type ?? supplierType(party.extractedCategory),
      email: sharedSender ? null : party.fromEmail,
    },
  };
}

/** The category the model chose when it is one of ours, else "other". */
export function supplierType(category: string | null): SupplierType {
  const value = category?.trim().toLowerCase() ?? "";

  return OWN_TYPES.has(value) ? (value as SupplierType) : "other";
}

/** The known vendor the sender's domain or a name points to. */
function knownVendor(party: InvoiceParty) {
  const domain = domainOf(party.fromEmail);
  const names = [party.extractedName, party.fromName]
    .map((name) => name?.toLowerCase() ?? "")
    .filter(Boolean);

  return (
    KNOWN_VENDORS.find((vendor) =>
      vendor.domains.some(
        (known) => domain === known || domain?.endsWith(`.${known}`),
      ),
    ) ??
    KNOWN_VENDORS.find((vendor) =>
      vendor.names.some((known) => names.some((name) => name.includes(known))),
    ) ??
    null
  );
}

/** A supplier with the same name, ignoring case, spaces and a trailing company suffix. */
function findByName(suppliers: Array<Supplier>, name: string): Supplier | null {
  const wanted = comparableName(name);
  if (!wanted) {
    return null;
  }

  return (
    suppliers.find((supplier) => comparableName(supplier.name) === wanted) ??
    null
  );
}

/** A name lowercased, without punctuation or a company suffix (Inc, Ltd, בע"מ). */
function comparableName(name: string): string {
  return name
    .toLowerCase()
    .replace(/בע"?מ|\b(inc|ltd|llc|gmbh|corp|co|limited)\b\.?/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Whether the address belongs to a billing service that sends for many vendors. */
function isSharedSender(email: string): boolean {
  const domain = domainOf(email);

  return SHARED_SENDER_DOMAINS.some(
    (shared) => domain === shared || !!domain?.endsWith(`.${shared}`),
  );
}

/** The address's domain, or null when it has none. */
function domainOf(email: string): string | null {
  return email.split("@")[1]?.trim() || null;
}
