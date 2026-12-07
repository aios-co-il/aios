import { assertEquals } from "jsr:@std/assert@1";
import { matchSupplier, supplierType } from "./suppliers.ts";

const SUPPLIERS = [
  { id: "s-vercel", name: "Vercel Inc.", email: null },
  { id: "s-designer", name: "דנה עיצובים", email: "dana@studio.co.il" },
];

Deno.test(
  "a known vendor's domain matches the tenant's supplier by its canonical name",
  () => {
    const match = matchSupplier(SUPPLIERS, {
      fromEmail: "invoices@vercel.com",
      fromName: "Vercel",
      extractedName: "Vercel Inc",
      extractedCategory: "software",
    });

    assertEquals(match, { supplier: SUPPLIERS[0] });
  },
);

Deno.test("the sender's address matches a supplier by email", () => {
  const match = matchSupplier(SUPPLIERS, {
    fromEmail: "dana@studio.co.il",
    fromName: "Dana",
    extractedName: "Dana Design Studio",
    extractedCategory: "design",
  });

  assertEquals(match, { supplier: SUPPLIERS[1] });
});

Deno.test(
  "an unknown known vendor is created with its canonical name and category",
  () => {
    const match = matchSupplier(SUPPLIERS, {
      fromEmail: "billing@cloudways.com",
      fromName: "Cloudways Billing",
      extractedName: "Cloudways Ltd",
      extractedCategory: "other",
    });

    assertEquals(match, {
      create: {
        name: "Cloudways",
        type: "software",
        email: "billing@cloudways.com",
      },
    });
  },
);

Deno.test(
  "a Stripe receipt names the merchant and never keeps Stripe's address",
  () => {
    const match = matchSupplier(
      [{ id: "s-stripe-first", name: "Ahrefs", email: null }, ...SUPPLIERS],
      {
        fromEmail: "receipts@stripe.com",
        fromName: "Some Tool",
        extractedName: "Some Tool Pte Ltd",
        extractedCategory: "software",
      },
    );

    assertEquals(match, {
      create: { name: "Some Tool Pte Ltd", type: "software", email: null },
    });
  },
);

Deno.test("Meta ad receipts are advertising", () => {
  const match = matchSupplier([], {
    fromEmail: "advertise-noreply@support.facebook.com",
    fromName: "Meta for Business",
    extractedName: null,
    extractedCategory: null,
  });

  assertEquals(match, {
    create: {
      name: "Meta",
      type: "advertising",
      email: "advertise-noreply@support.facebook.com",
    },
  });
});

Deno.test("a category that is not ours becomes other", () => {
  assertEquals(supplierType("software"), "software");
  assertEquals(supplierType("Advertising"), "advertising");
  assertEquals(supplierType("hosting"), "other");
  assertEquals(supplierType(null), "other");
});
