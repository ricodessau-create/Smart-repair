/** Auto-Updater: sucht, lädt und installiert Updates ausschließlich von ricodessau.de. */
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";

export const BASE = "https://ricodessau.de/downloads/";

export type Update = { version: string; file: string; sha256: string; size: number };
export type Progress = (percent: number, text: string) => void;

export function newer(candidate: string, current: string): boolean {
  const a = candidate.split(".").map(Number);
  const b = current.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  return false;
}

/** Sucht in der Download-Liste die neueste Windows-Version. */
export async function findUpdate(current: string, base = BASE): Promise<Update | undefined> {
  const response = await fetch(base + "liste.json", { cache: "no-store", signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`Die Update-Liste antwortet nicht (${response.status}).`);
  const list: any[] = await response.json();
  let best: Update | undefined;
  for (const item of list) {
    if (item?.app !== "smart-repair" || item.system !== "win") continue;
    // Nur schlichte Dateinamen und vollständige Prüfsummen.
    if (!/^[\w.-]+$/.test(item.datei) || !/^[0-9a-f]{64}$/.test(item.sha256) || !/^\d+\.\d+\.\d+$/.test(item.version)) continue;
    if (!newer(item.version, best?.version ?? current)) continue;
    best = { version: item.version, file: item.datei, sha256: item.sha256, size: Number(item.groesse) || 0 };
  }
  return best;
}

/** Lädt das Update und gibt es nur zurück, wenn die Prüfsumme stimmt. */
export async function download(update: Update, folder: string, report: Progress, base = BASE): Promise<string> {
  await mkdir(folder, { recursive: true });
  const target = join(folder, update.file);
  const response = await fetch(base + update.file);
  if (!response.ok || !response.body) throw new Error(`Download fehlgeschlagen (HTTP ${response.status}).`);
  const total = Number(response.headers.get("content-length")) || update.size;
  const hash = createHash("sha256");
  const out = createWriteStream(target);
  let done = 0;
  let shown = -1;
  try {
    for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
      hash.update(chunk);
      done += chunk.length;
      if (!out.write(chunk)) await new Promise((resolve) => out.once("drain", resolve));
      const percent = total ? Math.min(99, Math.floor((done / total) * 100)) : 0;
      if (percent !== shown) report((shown = percent), "Update wird geladen");
    }
    await new Promise<void>((resolve, reject) => out.end((error?: Error | null) => (error ? reject(error) : resolve())));
    if (hash.digest("hex") !== update.sha256) throw new Error("Das Update ist beschädigt und wurde verworfen.");
  } catch (error) {
    out.destroy();
    await rm(target, { force: true });
    throw error;
  }
  return target;
}

/** Startet das neue Setup, das die App ersetzt; `still` arbeitet unsichtbar und startet sie nicht neu. */
export function install(file: string, still = false) {
  spawn(file, still ? ["/UPDATE", "/S"] : ["/UPDATE"], { detached: true, stdio: "ignore" }).unref();
}

/** Hält die App aktuell: lädt neue Fassungen im Hintergrund, eingespielt werden sie beim Beenden. */
export class Updater {
  ready?: Update & { path: string };
  private busy?: Promise<string | undefined>;

  constructor(private current: string, private folder: string, private base = BASE) {}

  /** Nummer der fertig geladenen neuen Fassung; undefined, wenn alles aktuell ist. */
  check(): Promise<string | undefined> {
    return (this.busy ??= this.look().finally(() => (this.busy = undefined)));
  }

  private async look() {
    const update = await findUpdate(this.ready?.version ?? this.current, this.base);
    if (!update) {
      // Reste früherer Updates aufräumen.
      if (!this.ready) await rm(this.folder, { recursive: true, force: true }).catch(() => {});
      return this.ready?.version;
    }
    const path = join(this.folder, update.file);
    if (!(await intact(path, update.sha256))) {
      this.ready = undefined;
      await download(update, this.folder, () => {}, this.base);
    }
    this.ready = { ...update, path };
    return update.version;
  }
}

async function intact(path: string, sha256: string) {
  try {
    const hash = createHash("sha256");
    for await (const chunk of createReadStream(path)) hash.update(chunk as Buffer);
    return hash.digest("hex") === sha256;
  } catch {
    return false;
  }
}
