## Parallel agents
Several agents may work in this repository at the same time. The scripts are in `scripts/agents/` and the settings in `parallel-agents.json`.
- Before editing, run `node scripts/agents/claim.ts` and keep off other agents' files. A hook also lists the claims when a chat starts. If you need one of their files, ask the owner.
- Claim your files before editing: `node scripts/agents/claim.ts add <name> "<task>" <files or folders>`. Claim specific files or narrow folders, not whole source trees. If it warns about an overlap, stop and ask the owner. Release the claim once your work is committed: `node scripts/agents/claim.ts release <name>`.
- Big or long tasks, or when another agent is busy here: `node scripts/agents/worktree.ts new <name> "<task>"` makes a separate folder on branch `agent/<name>` with its own dev ports (in `.worktree.json`). Work and commit there. Then `node scripts/agents/worktree.ts finish <name>` rebases onto {{MAIN_BRANCH}}, runs the checks and fast-forwards {{MAIN_BRANCH}}, and `remove <name>` deletes the folder. Never delete a worktree by hand.
- Stage only your own files; never `git add -A` or `git add .`. The git-guard hook asks the owner before git commands that could take in or throw away someone else's uncommitted work.
- Commit as soon as your checks pass, so a stale copy of a file (for example, restored by a closed chat) can't silently undo your work.
- If `git status` shows changes you didn't make, stop and ask before committing, restoring or deploying.
- Deploy only from the main folder on {{MAIN_BRANCH}}. The deploy check refuses anything else.
