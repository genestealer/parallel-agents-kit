import assert from "node:assert/strict";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { git, makeRepo, script } from "./helpers.ts";

let repo: string;
let cleanup: () => void;
before(() => ({ repo, cleanup } = makeRepo()));
after(() => cleanup());

test("the hook says nothing without claims, and lists them once there are some", () => {
  assert.deepEqual(JSON.parse(script(repo, "claim.ts", ["hook"]).out), {});
  assert.match(script(repo, "claim.ts", ["add", "login", "Login form", "src/login.ts"]).out, /Claimed login/);
  const hook = JSON.parse(script(repo, "claim.ts", ["hook"]).out);
  assert.match(hook.additionalContext, /- login: Login form \[src\/login\.ts\]/);
  assert.equal(hook.hookSpecificOutput.hookEventName, "SessionStart");
  script(repo, "claim.ts", ["release", "login"]);
});

test("adding a claim warns about overlapping files and folders only", () => {
  script(repo, "claim.ts", ["add", "ui", "Restyle", "src/ui"]);
  const clash = script(repo, "claim.ts", ["add", "button", "Fix button", ".\\src\\ui\\button.ts"]).out;
  assert.match(clash, /Warning: overlaps ui \(Restyle\)/);
  const apart = script(repo, "claim.ts", ["add", "api", "API", "src/uix.ts", "server"]).out;
  assert.doesNotMatch(apart, /Warning/);
  const list = script(repo, "claim.ts").out;
  assert.match(list, /- ui:/);
  assert.match(list, /- button:/);
  for (const name of ["ui", "button", "api"]) script(repo, "claim.ts", ["release", name]);
  assert.match(script(repo, "claim.ts").out, /No claims/);
});

test("claims are shared by every worktree of the repository", () => {
  script(repo, "claim.ts", ["add", "shared", "Shared", "docs"]);
  const other = join(repo, "..", "other-tree");
  git(repo, "worktree", "add", "-q", "-b", "other", other);
  assert.match(script(other, "claim.ts").out, /- shared:/);
  git(repo, "worktree", "remove", other);
  script(repo, "claim.ts", ["release", "shared"]);
});

test("rejects bad names", () => {
  const r = script(repo, "claim.ts", ["add", "Bad Name", "x"]);
  assert.equal(r.status, 1);
  assert.match(r.err, /lower-case/);
});
