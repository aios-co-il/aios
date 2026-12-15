# Tracker specifics: GitHub issues

Issues live in `aios-co-il/aios`. Use `gh api` (REST) for every operation; page with `per_page=100&page=N`.

| Mechanic        | On GitHub                                                                                                                                                       |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Triage roles    | Labels `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`; an issue carries at most one, and changing role removes the old label.    |
| Claimed         | Label `agent-claimed` plus a comment with the timestamp and branch name.                                                                                        |
| In review       | An open PR whose body says `Closes #<n>`; the fix worker adds label `agent` to the issue when it opens that PR.                                                 |
| Issue ↔ PR link | `Closes #<n>` in the PR body. Because PRs target `develop`, GitHub does not auto-close the issue; the PR's author closes it after the merge lands on `develop`. |
| Priority order  | Label `priority/high`, then `priority/medium`, then none; oldest first within each rank.                                                                        |
| Exclusivity     | Enforced by the agent: remove the previous triage label in the same call that adds the new one.                                                                 |

`aios-co-il/aios` is public: issues and comments never carry secrets, tokens, phone numbers or customer message text.
