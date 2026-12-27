// Run before deploying or publishing. Refuses unless this is the main folder on the main branch with no uncommitted
// changes to tracked files: other agents (or a chat restoring stale copies) may have changed files nobody meant to
// ship, and deploying a worktree branch would drop everyone else's work. ALLOW_DIRTY=1 skips the clean-tree check.
import { git, mainBranch } from "./config.ts";

const cwd = process.cwd();
const top = git(cwd, "rev-parse", "--show-toplevel");
const trunk = mainBranch(top);
const inWorktree =
  git(cwd, "rev-parse", "--path-format=absolute", "--git-dir") !== git(cwd, "rev-parse", "--path-format=absolute", "--git-common-dir");

if (inWorktree || git(cwd, "rev-parse", "--abbrev-ref", "HEAD") !== trunk) {
  console.error(`Not deploying: deploy from the main folder on ${trunk}. Merge a worktree first: node scripts/agents/worktree.ts finish <name>.`);
  process.exit(1);
}

if (process.env.ALLOW_DIRTY !== "1") {
  const changed = git(cwd, "status", "--porcelain", "--untracked-files=no");
  if (changed) {
    console.error(`Not deploying: these tracked files have uncommitted changes.\n${changed}\n`);
    console.error("Commit them if they're meant to ship, or find out where they came from (git diff) before restoring them.");
    console.error("To deploy anyway, set ALLOW_DIRTY=1 (PowerShell: $env:ALLOW_DIRTY = '1').");
    process.exit(1);
  }
}
