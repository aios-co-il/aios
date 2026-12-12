// ─── MCP Tools ───────────────────────────────────────────────────────────────

export const TOOLS = [
  {
    name: "ask_manus",
    description:
      "Send any task or question to Manus AI (David's autonomous agent). " +
      "Manus has access to GitHub, Supabase, web browsing, code execution, and all connectors. " +
      "Use for research, analysis, writing, planning, investigation, data work, or anything that " +
      "requires autonomous multi-step execution. Asynchronous: returns a task URL to track progress. " +
      "Manus will notify David on WhatsApp when finished.",
    inputSchema: {
      type: "object",
      properties: {
        request: {
          type: "string",
          description:
            "What you want Manus to do, in plain language. Be clear and self-contained.",
        },
        context: {
          type: "string",
          description:
            "Optional extra context: links, file paths, data, constraints, acceptance criteria.",
        },
        agent_profile: {
          type: "string",
          description:
            "Optional Manus agent profile. Defaults to 'manus-1.6'. Options: manus-1.6, manus-lite, manus-max.",
        },
      },
      required: ["request"],
    },
  },
  {
    name: "request_dev_task",
    description:
      "Send a software-development task to Manus (David's coding agent). " +
      "Manus reads the AIOS repository, implements the change, and opens a pull request — " +
      "exactly the way David asks Manus to fix a bug or build a feature. " +
      "Use for bug fixes, new features, refactors, edge-function changes, migrations, or config work. " +
      "Asynchronous: returns a task URL; the PR appears once Manus finishes.",
    inputSchema: {
      type: "object",
      properties: {
        task: {
          type: "string",
          description:
            "Clear, self-contained description of the development work to perform.",
        },
        branch: {
          type: "string",
          description:
            "Optional target/base branch. If omitted Manus uses main.",
        },
        context: {
          type: "string",
          description:
            "Optional extra context: error logs, file paths, links, constraints.",
        },
      },
      required: ["task"],
    },
  },
];
