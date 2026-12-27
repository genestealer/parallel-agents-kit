---
name: parallel-agents
description: Set up or update coordination so several AI agent chats can work in one repository at the same time without editing the same files, staging each other's work or throwing it away. Installs file claims shown when each chat starts, a git-guard hook that asks before destructive git commands, a worktree per big task with its own dev ports, and a deploy check. Use when asked to set up parallel agents, a multi-agent workflow, several chats or agents in one repo, agent claims or locks, a git guard, or to update the parallel-agents kit in a project.
license: MIT
---

# Parallel agents

This skill sets up a project so independent agent chats can share one repository. It's for chats the owner starts whenever they like, each unaware of the others, often in the same folder. It's not for one agent splitting a task among subagents.

It has four parts:

1. **Claims** (`scripts/agents/claim.ts`). Each agent records the files it's working on in `<git common dir>/agent-claims/`. That folder is shared by every worktree and never committed. A sessionStart hook adds the current claims to every new chat. Adding a claim warns when it overlaps another one. Claims are advisory: agents keep to them because AGENTS.md says so.
2. **git-guard** (`scripts/agents/git-guard.ts`). A preToolUse hook that makes the agent ask the owner before running a git command that could take in or throw away another session's uncommitted work: `add -A`, `add .`, `commit -a`, `reset --hard`, `checkout -f`, whole-tree `restore`, `clean`, `stash`, `push`, `branch -D` or `worktree remove --force`. It lets everything through in Copilot cloud agent jobs (`COPILOT_AGENT_PROMPT` is set): they run alone in a throwaway sandbox, and there an "ask" counts as a refusal.
3. **Worktrees** (`scripts/agents/worktree.ts`). `new` gives a big task its own folder on branch `agent/<name>`, with its own dev ports, copied secrets, linked large folders and setup commands. `finish` rebases onto the main branch, runs the checks and fast-forwards. `remove` cleans up safely.
4. **Deploy check** (`scripts/agents/deploy-check.ts`). Refuses to deploy except from the main folder on the main branch with a clean tree (`ALLOW_DIRTY=1` overrides the clean-tree part).

The files to install are in this skill's `files/` folder.

## Requirements
- Node 22.18+ (it runs the `.ts` scripts directly) and git 2.31+.
- Hooks are read from `.github/hooks/*.json` by GitHub Copilot (VS Code agent mode, Copilot CLI and the cloud agent).

## Setting it up in a project

Work through these steps in order. Ask the owner when a step's answer isn't clear from the repository.

1. **Check the basics.**
   - Run `git status`. If there are uncommitted changes, note them: you must not stage or commit them.
   - Check `node --version` (needs 22.18+) in a fresh shell, the way hooks start one. If `node` isn't on that shell's PATH, the hook commands need its full path instead. On Windows that's usually `& "$env:ProgramFiles\nodejs\node.exe" scripts/agents/...` in the `powershell` entries. This matters: if the git-guard hook can't start, the harness refuses every terminal command.
2. **Copy the files.**
   - `files/scripts/agents/*.ts` go to `scripts/agents/` in the project.
   - `files/hooks/agent-claims.json` and `files/hooks/git-guard.json` go to `.github/hooks/`.
   - Don't overwrite other files in `.github/hooks/`. If the project already has a sessionStart or preToolUse hook, keep both.
3. **Write `parallel-agents.json`** at the repository root. Only include the keys that apply (see the comment at the top of `config.ts`):
   ```json
   {
     "mainBranch": "main",
     "ports": { "web": 5173, "api": 8787 },
     "copy": [".env"],
     "link": [],
     "setup": ["npm ci", "npm run build"],
     "check": ["npm run typecheck", "npm test"]
   }
   ```
   - `mainBranch`: the branch work is merged into and deployed from.
   - `ports`: the base port of each dev server (Vite, wrangler, Next, an API). Find them in package.json scripts and config files. Worktree n uses base + 10n.
   - `copy`: git-ignored files a fresh checkout needs to run, typically secrets such as `.env` or `.dev.vars`. Check `.gitignore`.
   - `link`: git-ignored folders too big to copy, such as a reference library or model weights. Never `node_modules`.
   - `setup`: what a fresh clone needs before it builds and runs: install dependencies, build, set up a local database. A command may be `{ "run": "...", "cwd": "sub/folder", "env": { "KEY": "1" } }`.
   - `check`: what must pass before merging: typecheck, lint, unit tests. Keep it to a few minutes.
4. **Give each worktree its own ports.** Skip this if there are no `ports`. Each worktree writes `.worktree.json` (`{ "name", "slot", "ports": { "web": 5183 } }`), and the main folder has none. Make each dev server use its port when the file exists, for example in `vite.config.ts`:
   ```ts
   import { existsSync, readFileSync } from "node:fs";
   const worktree = existsSync(".worktree.json") ? JSON.parse(readFileSync(".worktree.json", "utf8")) : null;
   export default defineConfig({ server: { port: worktree?.ports.web ?? 5173, strictPort: true } });
   ```
   Do the same for the other servers: a `--port` flag in a small launcher script, or the config file. Watch for proxies that point one server at another's port.
5. **Update `.gitignore`.** Add `.worktree.json`.
6. **Gate deploys.** If the project has a deploy or publish script, run `node scripts/agents/deploy-check.ts` first, e.g. `"deploy": "node scripts/agents/deploy-check.ts && <the existing command>"`. Skip this if there's nothing to deploy.
7. **Add the rules for agents.** Add the section in `files/AGENTS-section.md` to `AGENTS.md`, or to `.github/copilot-instructions.md` if that's what the project uses. Create `AGENTS.md` if neither exists. Replace `{{MAIN_BRANCH}}` with the branch name.
8. **Exclude the scripts from the project's typecheck** if it covers `scripts/` and fails on them. They import `./config.ts` with its extension and use Node's types.
9. **Verify.** Don't skip this.
   - `node scripts/agents/claim.ts add setup-test "Testing" src/a.ts`, then `add setup-test2 "Testing" src` (it must warn about the overlap), then `list`, then `release` both.
   - `'{"toolArgs":{"command":"git add -A"}}' | node scripts/agents/git-guard.ts` must print `"permissionDecision":"ask"`, and `git status` in the same payload must print `{}`. In PowerShell, pipe the string the same way. In bash, use `echo '...' |`.
   - `node scripts/agents/worktree.ts list` must run.
   - If you configured `setup` and the owner agrees (it takes as long as a fresh install), run `worktree.ts new setup-test "Testing"`, check the ports in `.worktree.json`, then `worktree.ts remove setup-test`.
   - Run `node scripts/agents/deploy-check.ts` in the main folder.
10. **Commit only the files you added or changed:** `scripts/agents/`, `.github/hooks/` (the two new files), `parallel-agents.json`, `.gitignore`, AGENTS.md and any config you edited. Stage them by name. Then tell the owner:
    - Hooks take effect in new chats.
    - Every agent should now claim before editing.
    - Big tasks go in a worktree. Open one with `code -n <path>`.

## Updating a project that already has it
- Copy `files/scripts/agents/*.ts` over the project's `scripts/agents/`, and show the owner the diff (`git diff scripts/agents`).
- Keep the project's `parallel-agents.json`, any full node path in its hook files, and its own edits to the AGENTS.md section. Merge in any new rules from `files/AGENTS-section.md` by hand.
- Run the checks in step 9 and commit.

## Day-to-day use
Agents follow the AGENTS.md section. In short:
- **Small fix:** claim the files, edit in the main folder, commit only your own files, release the claim.
- **Big task:** `worktree.ts new`, then work and commit there, then `finish`, then `remove`.
- **When unsure:** if `git status` shows something you didn't do, stop and ask.
