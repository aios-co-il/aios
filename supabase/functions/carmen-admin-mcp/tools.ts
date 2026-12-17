export const TOOLS = [
  {
    name: "fix_campaigner_access",
    description:
      "Give a campaigner access to a client's reports when they should see it but don't. " +
      "SAFE BY DESIGN: it only attaches the campaigner to the client if the campaigner ALREADY belongs to " +
      "that client's agency; otherwise it refuses (it never raises a role or grants out-of-scope access). " +
      "Use when a campaigner says they can't see a client that is within their agency. " +
      "Provide campaigner_id (from search_entities/campaigner) and client_id (from list_clients). " +
      "Returns a Hebrew outcome message: granted / already_assigned / refused_out_of_scope.",
    inputSchema: {
      type: "object",
      properties: {
        campaigner_id: {
          type: "string",
          description: "campaigners.id of the campaigner",
        },
        client_id: {
          type: "string",
          description: "clients.id of the client whose reports they should see",
        },
      },
      required: ["campaigner_id", "client_id"],
    },
  },
];
