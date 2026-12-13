/** The forced tool call OpenAI fills with the invoice fields. */
const TOOL = {
  type: "function",
  function: {
    name: "extract_invoice",
    description: "Extract invoice fields from the document image/PDF.",
    parameters: {
      type: "object",
      properties: {
        vendor_name: {
          type: "string",
          description: "Supplier / business name issuing the invoice",
        },
        invoice_number: { type: "string" },
        invoice_date: { type: "string", description: "ISO date YYYY-MM-DD" },
        total_amount: {
          type: "number",
          description: "Total amount including VAT",
        },
        vat_amount: { type: "number", description: "VAT amount only" },
        currency: { type: "string", description: "ILS, USD, EUR..." },
        description: {
          type: "string",
          description: "Short description of what was purchased",
        },
        suggested_category: {
          type: "string",
          description: "Hebrew expense category",
        },
      },
      required: ["vendor_name", "total_amount"],
      additionalProperties: false,
    },
  },
};

/** The OpenAI chat request that reads one invoice file through the tool. */
export function extractionRequest(dataUrl: string) {
  return {
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content:
          "You extract structured data from Israeli/Hebrew invoices and receipts. Always call the tool extract_invoice with the data you find. Use ILS as default currency unless otherwise specified.",
      },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: "Extract the invoice fields from this document.",
          },
          { type: "image_url", image_url: { url: dataUrl } },
        ],
      },
    ],
    tools: [TOOL],
    tool_choice: {
      type: "function",
      function: { name: "extract_invoice" },
    },
  };
}
