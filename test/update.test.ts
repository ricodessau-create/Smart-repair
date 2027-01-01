import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { newer, Updater } from "../src/update";

test("vergleicht Versionsnummern", () => {
  assert.equal(newer("0.3.0", "0.2.0"), true);
  assert.equal(newer("0.2.1", "0.2.0"), true);
  assert.equal(newer("0.2.0", "0.2.0"), false);
  assert.equal(newer("0.1.9", "0.2.0"), false);
  assert.equal(newer("1.0.0", "0.9.9"), true);
});

test("Updates laden im Hintergrund, werden geprüft und nur einmal geholt", async () => {
  const data = Buffer.from("setup 2");
  const entry = { app: "smart-repair", system: "win", version: "2.0.0", datei: "Setup.exe", sha256: createHash("sha256").update(data).digest("hex") };
  let list: any[] = [entry];
  let loads = 0;
  const web = createServer((req, res) => {
    if (req.url !== "/liste.json") loads++;
    res.end(req.url === "/liste.json" ? JSON.stringify(list) : data);
  });
  await new Promise<void>((resolve) => web.listen(0, resolve));
  const base = `http://127.0.0.1:${(web.address() as any).port}/`;
  const folder = join(await mkdtemp(join(tmpdir(), "sr-")), "update");
  try {
    const updater = new Updater("1.0.0", folder, base);
    assert.deepEqual(await Promise.all([updater.check(), updater.check()]), ["2.0.0", "2.0.0"]);
    assert.equal(await readFile(updater.ready!.path, "utf8"), "setup 2");
    assert.equal(await updater.check(), "2.0.0");
    // Nach einem Neustart der App wird die geladene Datei wiederverwendet.
    assert.equal(await new Updater("1.0.0", folder, base).check(), "2.0.0");
    assert.equal(loads, 1);
    // Nach dem Einspielen verschwinden die Reste.
    assert.equal(await new Updater("2.0.0", folder, base).check(), undefined);
    await assert.rejects(readFile(join(folder, "Setup.exe")));
    list = [{ ...entry, sha256: "0".repeat(64) }];
    const broken = new Updater("1.0.0", folder, base);
    await assert.rejects(broken.check(), /beschädigt/);
    assert.equal(broken.ready, undefined);
  } finally {
    web.close();
  }
});
