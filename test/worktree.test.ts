import assert from "node:assert/strict";
import { existsSync, lstatSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { git, makeRepo, script } from "./helpers.ts";

const config = {
  ports: { web: 5173, api: 8787 },
  copy: [".env"],
  link: ["big"],
  setup: ['node -e "require(\'fs\').writeFileSync(\'setup-ran\', \'yes\')"'],
  check: ['node -e "process.exit(0)"'],
};

test("new, finish and remove: ports, copies, links, claim, merge and clean-up", (t) => {
  const { root, repo, cleanup } = makeRepo(config);
  t.after(cleanup);
  writeFileSync(join(repo, ".env"), "SECRET=1\n");
  mkdirSync(join(repo, "big"));
  writeFileSync(join(repo, "big", "data.bin"), "data");

  const made = script(repo, "worktree.ts", ["new", "feature", "Big feature"]);
  assert.equal(made.status, 0, made.err);
  const tree = join(root, "project-wt", "feature");
  assert.deepEqual(JSON.parse(readFileSync(join(tree, ".worktree.json"), "utf8")), { name: "feature", slot: 1, ports: { web: 5183, api: 8797 } });
  assert.equal(readFileSync(join(tree, ".env"), "utf8"), "SECRET=1\n");
  assert.ok(lstatSync(join(tree, "big")).isSymbolicLink());
  assert.equal(readFileSync(join(tree, "setup-ran"), "utf8"), "yes");
  assert.match(script(repo, "claim.ts").out, /- feature: Big feature/);

  const second = script(repo, "worktree.ts", ["new", "second", "Another"]);
  assert.equal(second.status, 0, second.err);
  assert.equal(JSON.parse(readFileSync(join(root, "project-wt", "second", ".worktree.json"), "utf8")).ports.web, 5193);
  assert.equal(script(repo, "worktree.ts", ["remove", "second"]).status, 0);

  writeFileSync(join(tree, "draft.txt"), "unfinished");
  assert.equal(script(repo, "worktree.ts", ["finish", "feature"]).status, 1, "refuses with uncommitted work");
  rmSync(join(tree, "draft.txt"));
  writeFileSync(join(tree, "feature.txt"), "done");
  git(tree, "add", "feature.txt");
  git(tree, "commit", "-q", "-m", "feature");
  writeFileSync(join(repo, "meanwhile.txt"), "other work");
  git(repo, "add", "meanwhile.txt");
  git(repo, "commit", "-q", "-m", "meanwhile");

  const finished = script(repo, "worktree.ts", ["finish", "feature"]);
  assert.equal(finished.status, 0, finished.err);
  assert.equal(readFileSync(join(repo, "feature.txt"), "utf8"), "done");
  assert.equal(git(repo, "rev-list", "--merges", "--count", "main"), "0", "fast-forward, no merge commit");

  const removed = script(repo, "worktree.ts", ["remove", "feature"]);
  assert.equal(removed.status, 0, removed.err);
  assert.ok(!existsSync(tree));
  assert.equal(readFileSync(join(repo, "big", "data.bin"), "utf8"), "data", "the linked folder survives");
  assert.equal(git(repo, "branch", "--list", "agent/feature"), "");
  assert.match(script(repo, "claim.ts").out, /No claims/);
});

test("new refuses until .worktree.json is git-ignored", (t) => {
  const { repo, cleanup } = makeRepo({});
  t.after(cleanup);
  writeFileSync(join(repo, ".gitignore"), "");
  git(repo, "commit", "-q", "-am", "unignore");
  const r = script(repo, "worktree.ts", ["new", "x", "Task"]);
  assert.equal(r.status, 1);
  assert.match(r.err, /\.gitignore/);
});

test("deploy-check: main folder on the main branch with a clean tree only", (t) => {
  const { root, repo, cleanup } = makeRepo({});
  t.after(cleanup);
  assert.equal(script(repo, "deploy-check.ts").status, 0);

  writeFileSync(join(repo, ".gitignore"), "changed\n");
  const dirty = script(repo, "deploy-check.ts");
  assert.equal(dirty.status, 1);
  assert.match(dirty.err, /uncommitted/);
  assert.equal(script(repo, "deploy-check.ts", [], undefined, { ALLOW_DIRTY: "1" }).status, 0);
  git(repo, "checkout", "--", ".gitignore");

  const other = join(root, "other");
  git(repo, "worktree", "add", "-q", "-b", "side", other);
  assert.match(script(other, "deploy-check.ts").err, /main folder on main/);
  git(repo, "worktree", "remove", other);

  git(repo, "switch", "-q", "-c", "topic");
  assert.equal(script(repo, "deploy-check.ts").status, 1);
});
