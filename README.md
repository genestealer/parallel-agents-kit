# parallel-agents-kit

An agent skill for running several AI agent chats in one repository at the same time without them editing the same files, staging each other's work or wiping it out.

Most multi-agent setups assume one main agent that splits up the work and starts the others. This kit is for the other common case: you open separate chats whenever you like, each unaware of the others, and they all work in the same folder. It came out of a real project where up to half a dozen chats worked side by side.

## What it sets up

| Part | What it does | How |
|---|---|---|
| **Claims** | Each agent records the files it's working on. Every new chat is shown the current claims, and a new claim warns when it overlaps another. | `scripts/agents/claim.ts`, a sessionStart hook, and claims stored in `.git/agent-claims` (shared by every worktree, never committed) |
| **git-guard** | The agent must ask you before running a git command that could take in or throw away another chat's uncommitted work (`add -A`, `commit -a`, `reset --hard`, `checkout -f`, `clean`, `stash`, `push`, `branch -D` and so on). Copilot cloud agent jobs are let through: they run alone, and there an "ask" counts as a refusal. | a preToolUse hook, `scripts/agents/git-guard.ts` |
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

## Using it in a project

The skill is only the installer. The coordination itself lives in each project, because Copilot reads hooks from the project's `.github/hooks/` and the claims belong to that repository. So each project needs one setup:

1. Open the project and start a **new** chat (chats only see skills that were installed before they started).
2. Say **"set up parallel agents"**. Any similar wording works, such as "set up the multi-agent workflow": Copilot matches your request against the skill's description.

That's all you need to say. The agent will:
- copy the scripts and hooks in;
- work out your main branch, dev ports, secrets files, and setup and check commands, then write them to `parallel-agents.json`;
- give each worktree its own ports;
- put the check in front of your deploy script;
- add the AGENTS.md section;
- test it all and commit only its own files.

From then on, every new chat in that project sees the claims and is checked by git-guard automatically. The files are committed, so the project keeps working without the skill, on any computer and for anyone who clones it.

To update a project later, run `gh skill update parallel-agents`, then ask in that project for **"update the parallel-agents kit"**.

**All projects or one?** Install the skill for your user, as above: you only need it while setting up or updating, and one copy is easier to keep current. Install it into a single project instead (`--scope project`, committed to `.github/skills/`) if:
- other people work on the project and should be able to rerun the setup without installing anything;
- you use Copilot's cloud agent on GitHub, which can't see skills on your computer;
- you want the project fixed to one version of the kit.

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
