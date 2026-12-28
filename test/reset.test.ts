import assert from "node:assert/strict";
import test from "node:test";
import type { Run } from "../src/adb";
import { resetFromPc } from "../src/reset";

function phone(answers: { accounts?: string; owner?: string; wipe?: string | Error }) {
  const calls: string[] = [];
  const run: Run = async (_, args) => {
    const line = args.slice(2).join(" ");
    calls.push(line);
    if (line.includes("dumpsys account")) return answers.accounts ?? "Accounts: 0\n";
    if (line.includes("list users")) return "Users:\n\tUserInfo{0:Ich:c13} running\n";
    if (line.includes("set-device-owner")) return answers.owner ?? "Success: Device owner set to package\n";
    if (line.includes("broadcast")) {
      if (answers.wipe instanceof Error) throw answers.wipe;
      return answers.wipe ?? 'Broadcast completed: result=0, data="OK"\n';
    }
    return "";
  };
  return { run, calls };
}
const removed = (calls: string[]) => calls.includes("uninstall de.ricodessau.reset");

test("setzt ein freies Handy zurück", async () => {
  const { run, calls } = phone({});
  assert.equal((await resetFromPc(run, "A", "x.apk")).status, "started");
  assert.equal(removed(calls), false);
});

test("installiert nichts, solange Konten angemeldet sind", async () => {
  const { run, calls } = phone({ accounts: "  Account {name=max@example.com, type=com.google}\n" });
  const result = await resetFromPc(run, "A", "x.apk");
  assert.deepEqual(result, { status: "accounts", accounts: ["max@example.com (com.google)"], users: 1 });
  assert.ok(!calls.some((call) => call.startsWith("install")));
});

test("räumt bei Ablehnung wieder auf", async () => {
  for (const answers of [{ owner: "Error: not allowed" }, { wipe: 'Broadcast completed: result=0, data="ERROR nein"' }, { wipe: new Error("boom") }]) {
    const { run, calls } = phone(answers);
    assert.equal((await resetFromPc(run, "A", "x.apk")).status, "refused");
    assert.ok(removed(calls));
  }
});

test("Verbindungsabbruch beim Löschen gilt als gestartet", async () => {
  const { run } = phone({ wipe: new Error("error: closed") });
  assert.equal((await resetFromPc(run, "A", "x.apk")).status, "started");
});
