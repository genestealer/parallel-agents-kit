# parallel-agents-kit

An agent skill for running several AI agent chats in one repository at the same time without them editing the same files, staging each other's work or wiping it out.

Most multi-agent setups assume one main agent that splits up the work and starts the others. This kit is for the other common case: you open separate chats whenever you like, each unaware of the others, and they all work in the same folder. It came out of a real project where up to half a dozen chats worked side by side.

## What it sets up

| Part | What it does | How |
|---|---|---|
| **Claims** | Each agent records the files it's working on. Every new chat is shown the current claims, and a new claim warns when it overlaps another. | `scripts/agents/claim.ts`, a sessionStart hook, and claims stored in `.git/agent-claims` (shared by every worktree, never committed) |
| **git-guard** | The agent must ask you before running a git command that could take in or throw away another chat's uncommitted work (`add -A`, `commit -a`, `reset --hard`, `checkout -f`, `clean`, `stash`, `push`, `branch -D` and so on). | a preToolUse hook, `scripts/agents/git-guard.ts` |
| **Worktrees** | A big task gets its own folder on branch `agent/<name>`, with its own dev-server ports, copied secrets, linked large folders and setup. `finish` rebases, runs your checks and fast-forwards the main branch; `remove` cleans up without touching linked folders. | `scripts/agents/worktree.ts`, `parallel-agents.json` |
| **Deploy check** | Deploys only from the main folder, on the main branch, with nothing uncommitted. | `scripts/agents/deploy-check.ts` |
| **Rules** | A short AGENTS.md section: claim first, stage only your own files, commit as soon as checks pass, stop and ask about changes you didn't make. | `AGENTS.md` |

Claims are advisory: agents follow them because AGENTS.md tells them to. The git-guard hook and the deploy check are enforced in code.

## Install

The skill installs into your user folder, so it's available in every project. With GitHub CLI 2.90+:

```sh
gh skill install genestealer/parallel-agents-kit parallel-agents --scope user
```

Or copy `skills/parallel-agents/` into `~/.copilot/skills/` (all projects) or into a project's `.github/skills/` (that project only).

Then, in a project, ask your agent to **"set up parallel agents"**. It will:
- copy the scripts and hooks in;
- work out your main branch, dev ports, secrets files, and setup and check commands, then write them to `parallel-agents.json`;
- give each worktree its own ports;
- put the check in front of your deploy script;
- add the AGENTS.md section;
- test it all and commit only its own files.

To update a project later, install the new version of the skill and ask for **"update the parallel-agents kit"**.

## Requirements
- Node 22.18 or later. The scripts are TypeScript that Node runs directly, so nothing needs building.
- git 2.31 or later.
- GitHub Copilot in VS Code (agent mode) or Copilot CLI, which read hooks from `.github/hooks/`. The scripts work in any tool. Other tools only need their own hook config pointing at the same commands.

If `node` isn't on the PATH of the shell that hooks run in, put its full path in the hook files. A git-guard hook that can't start makes Copilot refuse every terminal command. The skill checks this during setup.

## Day to day

```sh
node scripts/agents/claim.ts                                # who's working on what
node scripts/agents/claim.ts add login "Login form" src/login.ts src/auth
node scripts/agents/claim.ts release login

node scripts/agents/worktree.ts new search "Search page"    # ../<repo>-wt/search on agent/search
node scripts/agents/worktree.ts finish search               # rebase, checks, fast-forward main
node scripts/agents/worktree.ts remove search
```

## Development

```sh
npm ci
npm run typecheck
npm test
```

The tests build throwaway repositories and run the scripts the way a project would.

## Licence
MIT
