import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const files = fileURLToPath(new URL("../skills/parallel-agents/files/scripts/agents", import.meta.url));

export const git = (cwd: string, ...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();

/** A throwaway repository (in its own temp folder, so worktrees land beside it) with the scripts installed. */
export function makeRepo(config?: object): { root: string; repo: string; cleanup: () => void } {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "pak-")));
  const repo = join(root, "project");
  execFileSync("git", ["init", "-q", "-b", "main", repo]);
  git(repo, "config", "user.name", "Test");
  git(repo, "config", "user.email", "test@localhost");
  git(repo, "config", "core.autocrlf", "false");
  cpSync(files, join(repo, "scripts", "agents"), { recursive: true });
  writeFileSync(join(repo, ".gitignore"), ".worktree.json\n.env\nbig\nsetup-ran\n");
  if (config) writeFileSync(join(repo, "parallel-agents.json"), JSON.stringify(config, null, 2));
  git(repo, "add", ".");
  git(repo, "commit", "-q", "-m", "init");
  return { root, repo, cleanup: () => rmSync(root, { recursive: true, force: true, maxRetries: 5 }) };
}

/** Runs one of the installed scripts with node, the way a project would. */
export function script(cwd: string, name: string, args: string[] = [], input?: string, env: NodeJS.ProcessEnv = {}) {
  const r = spawnSync(process.execPath, [join(cwd, "scripts", "agents", name), ...args], { cwd, input, encoding: "utf8", env: { ...process.env, ...env } });
  return { status: r.status, out: r.stdout, err: r.stderr };
}
