import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import type { Run } from "../src/adb";
import { backup, localName, parseFileList, parseRows, restore, toVCard } from "../src/backup";
import { identify } from "../src/catalog";
import { detect } from "../src/device";

/** Ein nachgestelltes Handy: merkt sich Dateien und beantwortet die Befehle. */
function phone(files: Record<string, string>): Run {
  return async (tool, args) => {
    if (tool === "fastboot") return "";
    if (args[0] === "devices") return "List of devices attached\nABC\tdevice\nDEF\tunauthorized\n";
    const [, , command, a = "", b = ""] = args;
    if (command === "pull") { await writeFile(args[5]!, files[args[4]!]!); return ""; }
    if (command === "push") { files[b] = await readFile(a, "utf8"); return ""; }
    if (a === "getprop") return "[ro.product.manufacturer]: [Nothing]\n[ro.product.model]: [A063]\n[ro.build.version.release]: [15]\n";
    if (a.startsWith("for d")) return Object.entries(files).map(([path, data]) => `${data.length}|${path}`).join("\n");
    if (a.includes("contacts/contacts")) return "Row: 0 _id=1, display_name=Muster, Max\n";
    if (a.includes("phone_v2")) return "Row: 0 contact_id=1, data1=+49 340 123\n";
    return "";
  };
}

test("erkennt Gerät und Modell", async () => {
  const [ready, locked] = await detect(phone({}));
  assert.deepEqual([ready!.brand, ready!.name, ready!.android], ["Nothing", "Phone (1)", "15"]);
  assert.equal(locked!.mode, "unauthorized");
  assert.equal(identify("samsung", "SM-G781B").name, "Galaxy S20 FE 5G");
  assert.equal(identify("nothing", "A142P").name, "Phone (2a) Plus");
});

test("sichert und spielt zurück", async () => {
  const dir = await mkdtemp(join(tmpdir(), "sr-"));
  const source = { "/sdcard/DCIM/a:b.jpg": "bild", "/sdcard/DCIM/A_B.jpg": "anderes", "/sdcard/Download/x.apk": "nein" };
  const manifest = await backup(phone(source), "ABC", "Test", dir, () => {});
  assert.equal(manifest.files.length, 2);
  assert.equal(manifest.contacts, 1);
  assert.match(await readFile(join(dir, "Kontakte.vcf"), "utf8"), /FN:Muster\\, Max\r\nTEL;TYPE=CELL:\+49 340 123/);
  const empty: Record<string, string> = {};
  const result = await restore(phone(empty), "ABC", dir, () => {});
  assert.equal(result.restored, 2);
  assert.equal(empty["/sdcard/DCIM/a:b.jpg"], "bild");
});

test("verweigert beschädigte Dateien und fremde Pfade", async () => {
  const dir = await mkdtemp(join(tmpdir(), "sr-"));
  await mkdir(join(dir, "Dateien"), { recursive: true });
  await writeFile(join(dir, "Dateien", "a.jpg"), "x");
  const entry = { path: "/system/a.jpg", size: 1, local: "a.jpg", sha256: "0" };
  await writeFile(join(dir, "sicherung.json"), JSON.stringify({ version: 1, files: [entry, { ...entry, path: "/sdcard/a.jpg" }], contacts: 0 }));
  assert.equal((await restore(phone({}), "ABC", dir, () => {})).failed.length, 2);
});

test("hilfsfunktionen", () => {
  assert.equal(parseFileList("3|/sdcard/DCIM/../x.jpg\n3|/sdcard/DCIM/ok.MP4").length, 1);
  const taken = new Set<string>();
  assert.equal(localName("/sdcard/DCIM/con.jpg", taken), "DCIM/_con.jpg");
  assert.equal(localName("/sdcard/DCIM/CON.jpg", taken), "DCIM/_CON (2).jpg");
  assert.deepEqual(parseRows("Row: 0 _id=7, display_name=a=b, c\r\n", "_id", "display_name"), [["7", "a=b, c"]]);
  assert.equal(toVCard([]), "");
});
