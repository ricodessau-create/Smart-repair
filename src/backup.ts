/** Sichern und Zurückspielen von Bildern, Videos und Kontakten. */
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import type { Run } from "./adb";

const FOLDERS = ["DCIM", "Pictures", "Movies", "Download", "Android/media/com.whatsapp/WhatsApp/Media"];
const MEDIA = /\.(jpe?g|png|gif|webp|heic|heif|dng|bmp|mp4|mov|m4v|3gp|mkv|webm|avi)$/i;

export type RemoteFile = { path: string; size: number };
export type Entry = RemoteFile & { local: string; sha256: string };
export type Manifest = { version: 1; device: string; created: string; files: Entry[]; failed: string[]; contacts: number };
export type Progress = (done: number, total: number, name: string) => void;

export function parseFileList(output: string): RemoteFile[] {
  return output.split(/\r?\n/).flatMap((line) => {
    const cut = line.indexOf("|");
    const path = line.slice(cut + 1);
    const size = Number(line.slice(0, cut));
    return cut > 0 && Number.isFinite(size) && safeRemote(path) && MEDIA.test(path) ? [{ path, size }] : [];
  });
}

/** Nur Dateien im gemeinsamen Speicher, ohne Ausbruch nach oben. */
export const safeRemote = (path: string) => path.startsWith("/sdcard/") && !path.split("/").includes("..");

/** Gerätepfad → Dateiname, den auch Windows annimmt. */
export function localName(path: string, taken: Set<string>): string {
  const parts = path.slice("/sdcard/".length).split("/").map((part) => {
    const clean = part.replace(/[<>:"\\|?*\u0000-\u001f]/g, "_").replace(/[. ]+$/, "_");
    return /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(clean) ? `_${clean}` : clean;
  });
  let name = parts.join("/");
  // Windows unterscheidet Groß und Klein nicht: nie eine Datei überschreiben.
  for (let n = 2; taken.has(name.toLowerCase()); n++) name = parts.join("/").replace(/(\.[^./]*)?$/, ` (${n})$1`);
  taken.add(name.toLowerCase());
  return name;
}

async function sha256(file: string): Promise<string> {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
}

export async function listMedia(run: Run, serial: string): Promise<RemoteFile[]> {
  const dirs = FOLDERS.map((folder) => `'/sdcard/${folder}'`).join(" ");
  // Fehlende Ordner (z. B. ohne WhatsApp) sind kein Fehler.
  const command = `for d in ${dirs}; do [ -d "$d" ] && find "$d" -type f -exec stat -c '%s|%n' {} +; done; true`;
  return parseFileList(await run("adb", ["-s", serial, "shell", command]));
}

export type Contact = { name: string; phones: string[]; emails: string[] };

/** Zeilen von `content query`; die Textspalte steht immer zuletzt und darf Kommas enthalten. */
export function parseRows(output: string, idColumn: string, textColumn: string): Array<[string, string]> {
  const pattern = new RegExp(`^Row: \\d+ ${idColumn}=(\\d+), ${textColumn}=(.*)$`, "gm");
  return [...output.replace(/\r/g, "").matchAll(pattern)].map((match) => [match[1], match[2]]);
}

export async function readContacts(run: Run, serial: string): Promise<Contact[]> {
  const query = (args: string) => run("adb", ["-s", serial, "shell", `content query --uri content://com.android.contacts/${args}`]);
  const names = parseRows(await query("contacts --projection _id:display_name"), "_id", "display_name");
  const data = async (type: string) =>
    parseRows(await query(`data --projection contact_id:data1 --where "mimetype='vnd.android.cursor.item/${type}'"`), "contact_id", "data1");
  const phones = await data("phone_v2");
  const emails = await data("email_v2");
  const values = (rows: Array<[string, string]>, id: string) =>
    [...new Set(rows.filter(([row, value]) => row === id && value !== "NULL").map(([, value]) => value))];
  return names.map(([id, name]) => ({ name: name === "NULL" ? "" : name, phones: values(phones, id), emails: values(emails, id) }))
    .filter((contact) => contact.phones.length || contact.emails.length);
}

export function toVCard(contacts: Contact[]): string {
  const escape = (text: string) => text.replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\n/g, "\\n");
  return contacts.map((contact) => {
    const name = contact.name || contact.phones[0] || contact.emails[0];
    return ["BEGIN:VCARD", "VERSION:3.0", `N:${escape(name)};;;;`, `FN:${escape(name)}`,
      ...contact.phones.map((phone) => `TEL;TYPE=CELL:${escape(phone)}`),
      ...contact.emails.map((email) => `EMAIL:${escape(email)}`), "END:VCARD", ""].join("\r\n");
  }).join("");
}

export async function backup(run: Run, serial: string, device: string, target: string, progress: Progress): Promise<Manifest & { contactsError?: string }> {
  await mkdir(target, { recursive: true });
  const files = await listMedia(run, serial);
  const manifest: Manifest & { contactsError?: string } = { version: 1, device, created: new Date().toISOString(), files: [], failed: [], contacts: 0 };
  const taken = new Set<string>();
  for (const [index, file] of files.entries()) {
    progress(index, files.length, file.path);
    const local = localName(file.path, taken);
    const full = join(target, "Dateien", local);
    try {
      await mkdir(dirname(full), { recursive: true });
      await run("adb", ["-s", serial, "pull", "-a", file.path, full]);
      // Erst gesichert, wenn die Größe stimmt.
      if ((await stat(full)).size !== file.size) throw new Error("Größe stimmt nicht");
      manifest.files.push({ ...file, local, sha256: await sha256(full) });
    } catch {
      manifest.failed.push(file.path);
    }
  }
  try {
    const contacts = await readContacts(run, serial);
    await writeFile(join(target, "Kontakte.vcf"), toVCard(contacts), "utf8");
    manifest.contacts = contacts.length;
  } catch (error) {
    manifest.contactsError = (error as Error).message;
  }
  await writeFile(join(target, "sicherung.json"), JSON.stringify(manifest, null, 2), "utf8");
  progress(files.length, files.length, "");
  return manifest;
}

export async function restore(run: Run, serial: string, source: string, progress: Progress) {
  const manifest = JSON.parse(await readFile(join(source, "sicherung.json"), "utf8")) as Manifest;
  if (manifest.version !== 1 || !Array.isArray(manifest.files)) throw new Error("Das ist keine Smart-Repair-Sicherung.");
  const root = resolve(source, "Dateien");
  const failed: string[] = [];
  for (const [index, file] of manifest.files.entries()) {
    progress(index, manifest.files.length, file.path);
    const full = resolve(root, file.local);
    try {
      if (!safeRemote(file.path) || !full.startsWith(root + sep)) throw new Error("ungültiger Pfad");
      if ((await sha256(full)) !== file.sha256) throw new Error("Datei auf dem PC verändert oder beschädigt");
      await run("adb", ["-s", serial, "push", full, file.path]);
    } catch {
      failed.push(file.path);
    }
  }
  let contacts = false;
  if (manifest.contacts > 0) {
    await run("adb", ["-s", serial, "push", join(source, "Kontakte.vcf"), "/sdcard/Download/Kontakte.vcf"]);
    contacts = true;
  }
  // Galerie neu einlesen (ab Android 11); ältere Geräte tun das selbst beim Neustart.
  await run("adb", ["-s", serial, "shell", "content call --method scan_volume --uri content://media --arg external_primary"]).catch(() => "");
  progress(manifest.files.length, manifest.files.length, "");
  return { restored: manifest.files.length - failed.length, failed, contacts };
}
