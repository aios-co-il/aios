// Routines /fire hard limit on the `text` field.

export const TOOLS = [
  {
    name: "request_dev_task",
    description:
      "Send a software-development task to Claude (David's coding agent / Claude Code). " +
      "Claude reads the AIOS repository, implements the change on a branch, and opens a pull request — " +
      "exactly the way David asks Claude to fix a bug or build a feature. " +
      "Use for bug fixes, new features, refactors, edge-function changes, or config work in the codebase. " +
      "Asynchronous: returns a session URL to track progress; the PR appears once Claude finishes. " +
      "Write the task clearly and self-contained, like a ticket for a senior engineer.",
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
            "Optional target/base branch. If omitted Claude uses a default claude/ branch.",
        },
        context: {
          type: "string",
          description:
            "Optional extra context: error logs, file paths, links, constraints, acceptance criteria.",
        },
      },
      required: ["task"],
    },
  },
  {
    name: "ask_claude",
    description:
      "Ask Claude (David's general assistant) to perform ANY task — research, analysis, writing, " +
      "planning, investigation — the same way David asks Claude. Runs a real Claude Code cloud session " +
      "with repository and connector access. Asynchronous: returns a session URL; Claude reports its work " +
      "in the session and may open a PR with notes/results.",
    inputSchema: {
      type: "object",
      properties: {
        request: {
          type: "string",
          description: "What you want Claude to do, in plain language.",
        },
        context: {
          type: "string",
          description: "Optional extra context or constraints.",
        },
      },
      required: ["request"],
    },
  },
];
