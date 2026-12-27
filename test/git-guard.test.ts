import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { makeRepo, script } from "./helpers.ts";

let repo: string;
let cleanup: () => void;
before(() => ({ repo, cleanup } = makeRepo()));
after(() => cleanup());

// COPILOT_AGENT_PROMPT unset, so the tests hold even when a Copilot cloud agent runs them.
const ask = (command: string) =>
  JSON.parse(script(repo, "git-guard.ts", [], JSON.stringify({ toolArgs: { command } }), { COPILOT_AGENT_PROMPT: undefined }).out);

test("asks before commands that take in or throw away other sessions' work", () => {
  for (const command of [
    "git add -A",
    "git add .",
    "git add --update",
    "git commit -am msg",
    "git reset --hard HEAD",
    "git checkout -- .",
    "git checkout -f main",
    "git switch --discard-changes main",
    "git restore :/",
    "git clean -fd",
    "git stash",
    "git stash pop",
    "git push origin main",
    "git worktree remove --force ../x",
    "git branch -D old",
    "git branch -df old",
    "git branch -d -f old",
    "git branch --delete --force old",
    'git -c user.name="A B" commit -a -m x',
    "npm test; git add -A",
    "& \"C:\\Program Files\\Git\\cmd\\git.exe\" reset --hard",
  ]) {
    const out = ask(command);
    assert.equal(out.permissionDecision, "ask", command);
    assert.equal(out.hookSpecificOutput.permissionDecision, "ask", command);
  }
});

test("lets everyday commands through", () => {
  for (const command of [
    "git status",
    "git add src/app.ts",
    'git -c user.name="A B" -c user.email=a@b commit -m "msg"',
    "git checkout -- src/app.ts",
    "git clean -n",
    "git stash list",
    "git branch -d merged",
    "git branch -f moved HEAD~1",
    "git worktree remove ../x",
    "npm run build",
  ]) {
    assert.deepEqual(ask(command), {}, command);
  }
});

test("lets everything through in a Copilot cloud agent job", () => {
  const r = script(repo, "git-guard.ts", [], JSON.stringify({ toolArgs: { command: "git add -A" } }), { COPILOT_AGENT_PROMPT: "fix the bug" });
  assert.deepEqual(JSON.parse(r.out), {});
});

test("reads the VS Code payload and never fails on bad input", () => {
  const vscode = script(repo, "git-guard.ts", [], JSON.stringify({ tool_input: JSON.stringify({ command: "git add -A" }) }), { COPILOT_AGENT_PROMPT: undefined });
  assert.equal(JSON.parse(vscode.out).permissionDecision, "ask");
  for (const input of ["", "not json", "{}", '{"toolArgs":{"command":42}}']) {
    const r = script(repo, "git-guard.ts", [], input);
    assert.equal(r.status, 0);
    assert.deepEqual(JSON.parse(r.out), {});
  }
});
