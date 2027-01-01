/** How create_signature_document presents itself to an MCP client. */
import { SIGNATURE_FIELD_OPTIONS } from "../../_shared/signature/field-types.ts";
import { MAX_FIELDS, MAX_SIGNERS } from "./request.ts";

export const NAME = "create_signature_document";

export const SIGNATURE_DOCUMENT_TOOLS = [
  {
    name: NAME,
    description:
      "Put a local PDF up for digital signature in AIOS. First upload it with get_file_upload_links, then pass the returned path here. Returns a personal signing_link for each signer. It sends nothing to anyone and never signs: give the link to the user who asked, and send it to another person only after that user approved. Look at the page before you place a field: x and y are the field's top left corner, in percent of the page's width and height from the page's top left corner. A signer with no signature field gets one at the bottom left of the last page, which can cover text that is there; the answer lists every field's place. A field can't be moved after this call, so to change one create the document again and tell the user which one to delete. When everyone has signed, AIOS emails the signed PDF to the signers and to the user.",
    inputSchema: {
      type: "object",
      required: ["file_path", "title", "signers"],
      properties: {
        file_path: {
          type: "string",
          description: "The path get_file_upload_links returned for the PDF",
        },
        title: { type: "string", description: "The name signers see" },
        signers: {
          type: "array",
          minItems: 1,
          maxItems: MAX_SIGNERS,
          items: {
            type: "object",
            required: ["name", "email"],
            properties: {
              name: { type: "string" },
              email: { type: "string" },
            },
          },
        },
        fields: {
          type: "array",
          maxItems: MAX_FIELDS,
          description: "Optional. What each signer fills in, and where.",
          items: {
            type: "object",
            required: ["page", "x", "y"],
            properties: {
              type: {
                type: "string",
                enum: SIGNATURE_FIELD_OPTIONS.map(({ type }) => type),
                description: "Default signature",
              },
              page: { type: "integer", description: "From 1" },
              x: { type: "number", description: "0 to 100, from the left" },
              y: { type: "number", description: "0 to 100, from the top" },
              width: {
                type: "number",
                description: "Percent of the page; a signature is 28 wide",
              },
              height: {
                type: "number",
                description: "Percent of the page; a signature is 10 high",
              },
              signer: {
                type: "integer",
                description:
                  "Whose field: the place in signers, from 1. Default 1",
              },
            },
          },
        },
      },
    },
  },
];
