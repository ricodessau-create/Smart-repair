import { app, BrowserWindow, dialog, ipcMain, shell } from "electron";
import { join } from "node:path";
import { installTools, runner, TERMS_URL, toolsReady } from "./adb";
import { backup, restore } from "./backup";
import { CATALOG } from "./catalog";
import { detect } from "./device";
import { resetFromPc } from "./reset";
import { download, findUpdate, install as installUpdate } from "./update";

let window: BrowserWindow;
let busy = false;
let pendingUpdate: Awaited<ReturnType<typeof findUpdate>>;
/** Handys (Seriennummer), die in dieser Sitzung vollständig gesichert wurden. */
const saved = new Set<string>();

const helperApk = () => (app.isPackaged ? join(process.resourcesPath, "smart-repair-reset.apk") : join(__dirname, "..", "helper", "smart-repair-reset.apk"));

const dir = () => app.getPath("userData");
const run = runner(app.getPath("userData"));

/** Nur diese Seiten lassen sich öffnen. */
const LINKS: Record<string, string> = {
  terms: TERMS_URL,
  Nothing: "https://github.com/spike0en/nothing_archive",
  Samsung: "https://www.samsung.com/de/apps/smart-switch/",
  Honor: "https://www.honor.com/global/tech/honor-suite/",
  Google: "https://flash.android.com/",
};

const progress = (done: number, total: number, name: string) => window.webContents.send("progress", done, total, name);
const adb = (serial: string, ...args: string[]) => run("adb", ["-s", serial, ...args]);

async function pick(title: string, properties: Array<"openDirectory" | "openFile" | "createDirectory">, zip = false) {
  const result = await dialog.showOpenDialog(window, { title, properties, filters: zip ? [{ name: "Firmware", extensions: ["zip"] }] : [] });
  return result.canceled ? undefined : result.filePaths[0];
}

/** Lange Aufgaben laufen nie gleichzeitig. */
async function job<T>(task: () => Promise<T>): Promise<T> {
  if (busy) throw new Error("Es läuft schon eine Aufgabe.");
  busy = true;
  try {
    return await task();
  } finally {
    busy = false;
  }
}

const actions: Record<string, (...args: string[]) => unknown> = {
  info: () => ({ ready: toolsReady(dir()), catalog: CATALOG }),
  installTools: () => job(() => installTools(dir())),
  detect: () => (busy || !toolsReady(dir()) ? null : detect(run)),
  link: (key) => (LINKS[key] ? shell.openExternal(LINKS[key]) : undefined),
  checkUpdate: () => job(async () => {
    if (!app.isPackaged) return undefined;
    // Ohne Netz oder Liste startet die App einfach normal weiter.
    const update = await findUpdate(app.getVersion()).catch(() => undefined);
    pendingUpdate = update;
    return update?.version;
  }),
  installUpdate: () => job(async () => {
    if (!pendingUpdate) return "none";
    const file = await download(pendingUpdate, join(app.getPath("temp"), "RicoDessau-Smart-Repair-Update"), (percent, text) => progress(percent, 100, text));
    installUpdate(file);
    setTimeout(() => app.quit(), 400);
    return "restart";
  }),
  backup: (serial, name) => job(async () => {
    const base = await pick("Wohin sichern?", ["openDirectory", "createDirectory"]);
    if (!base) return null;
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    const target = join(base, `SmartRepair-Sicherung-${stamp}`);
    saved.delete(serial);
    const result = await backup(run, serial, name, target, progress);
    if (!result.failed.length && !result.contactsError) saved.add(serial);
    return { target, ...result };
  }),
  restore: (serial) => job(async () => {
    const source = await pick("Welche Sicherung zurückspielen?", ["openDirectory"]);
    return source ? restore(run, serial, source, progress) : null;
  }),
  reset: (serial) => job(async () => {
    // Die Prüfung liegt hier und nicht in der Oberfläche.
    if (!saved.has(serial)) return { status: "nobackup" };
    const answer = await dialog.showMessageBox(window, {
      type: "warning", buttons: ["Abbrechen", "Jetzt alles löschen"], defaultId: 0, cancelId: 0,
      message: "Handy jetzt auf Werkseinstellungen zurücksetzen?",
      detail: "Alle Daten auf dem Handy werden gelöscht. Das lässt sich nicht rückgängig machen.",
    });
    if (answer.response !== 1) return null;
    const result = await resetFromPc(run, serial, helperApk());
    if (result.status === "started") saved.delete(serial);
    return result;
  }),
  updates: (serial) => adb(serial, "shell", "am start -a android.settings.SYSTEM_UPDATE_SETTINGS"),
  recovery: (serial) => adb(serial, "reboot", "recovery"),
  copyFirmware: (serial) => job(async () => {
    const zip = await pick("Firmware-ZIP wählen", ["openFile"], true);
    if (!zip) return false;
    await adb(serial, "shell", "mkdir -p /sdcard/ota");
    await adb(serial, "push", zip, "/sdcard/ota/update.zip");
    return true;
  }),
  // Die Wiederherstellung des Handys prüft die Signatur und lehnt fremde Pakete ab.
  sideload: (serial) => job(async () => {
    const zip = await pick("Firmware-ZIP wählen", ["openFile"], true);
    if (!zip) return false;
    await adb(serial, "sideload", zip);
    return true;
  }),
};

app.whenReady().then(() => {
  for (const [name, action] of Object.entries(actions)) ipcMain.handle(name, (_, ...args: string[]) => action(...args));
  window = new BrowserWindow({
    width: 1120, height: 780, minWidth: 900, minHeight: 640, backgroundColor: "#080b18", title: "RicoDessau Smart Repair",
    autoHideMenuBar: true, webPreferences: { preload: join(__dirname, "preload.js") },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  // Ein laufendes Sichern oder Flashen nicht versehentlich abbrechen.
  window.on("close", (event) => {
    if (busy && dialog.showMessageBoxSync(window, { type: "warning", buttons: ["Weiterlaufen lassen", "Trotzdem beenden"], message: "Es läuft noch eine Aufgabe." }) === 0) event.preventDefault();
  });
  void window.loadFile(join(__dirname, "ui", "index.html"));
});
app.on("window-all-closed", () => app.quit());
