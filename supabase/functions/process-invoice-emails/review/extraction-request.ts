/** The OpenAI chat request that reads one invoice file through a forced tool call. */
export function extractionRequest(mimeType: string, base64Data: string) {
  const mediaType =
    mimeType === "application/pdf" ? "application/pdf" : mimeType;
  return {
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content:
          "You are an invoice data extraction assistant. Extract the invoice name/description, total amount, and supplier/vendor name from the provided invoice. The invoice may be in Hebrew or English. Always use the extract_invoice_data tool.",
      },
      {
        role: "user",
        content: [
          {
            type: "image_url",
            image_url: {
              url: `data:${mediaType};base64,${base64Data}`,
            },
          },
          {
            type: "text",
            text: "Extract the invoice name/title, total amount, and supplier/vendor name from this invoice.",
          },
        ],
      },
    ],
    tools: [
      {
        type: "function",
        function: {
          name: "extract_invoice_data",
          description: "Extract invoice data",
          parameters: {
            type: "object",
            properties: {
              invoice_name: {
                type: "string",
                description: "Invoice name/title/description",
              },
              invoice_amount: {
                type: "number",
                description: "Total amount",
              },
              supplier_name: {
                type: "string",
                description: "Supplier/vendor name",
              },
            },
            required: ["invoice_name", "invoice_amount"],
            additionalProperties: false,
          },
        },
      },
    ],
    tool_choice: {
      type: "function",
      function: { name: "extract_invoice_data" },
    },
  };
}
