import type { Device } from "../device";

declare const repair: {
  call(name: string, ...args: unknown[]): Promise<any>;
  onProgress(listener: (done: number, total: number, name: string) => void): void;
};

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const brand = $<HTMLSelectElement>("brand");
const model = $<HTMLSelectElement>("model");

let catalog: Record<string, string[]> = {};
let device: Device | undefined;
let working = false;
let shown = "";

function options(select: HTMLSelectElement, values: string[], selected = "") {
  const list = selected && !values.includes(selected) ? [selected, ...values] : values;
  select.replaceChildren(new Option("Bitte wählen", ""), ...list.map((value) => new Option(value, value)));
  select.value = selected;
}

function update() {
  for (const button of all(".needs-ready") as HTMLButtonElement[]) button.disabled = working || device?.mode !== "ready";
  for (const button of all(".needs-sideload") as HTMLButtonElement[]) button.disabled = working || device?.mode !== "sideload";
  const known = ["Nothing", "Samsung", "Honor", "Google"].includes(brand.value) ? brand.value : "other";
  for (const card of all("[data-brand]")) card.hidden = card.dataset.brand !== known;
  for (const guide of all("[data-guide]")) guide.hidden = guide.dataset.guide !== known;
}

const HINTS: Record<string, string> = {
  unauthorized: "Bitte am Handy „USB-Debugging zulassen“ bestätigen.",
  offline: "Das Handy antwortet nicht. Kabel kurz abziehen und neu anschließen.",
  recovery: "Das Handy ist im Wiederherstellungsmodus.",
  sideload: "Bereit, ein Firmware-Paket zu empfangen.",
  fastboot: "Das Handy ist im Fastboot-Modus. Marke und Modell bitte unten wählen.",
};
const MODES: Record<string, string> = { ready: "verbunden", unauthorized: "wartet auf Freigabe", offline: "offline", recovery: "Recovery", sideload: "Sideload", fastboot: "Fastboot" };

async function poll() {
  try {
    const devices: Device[] | null = await repair.call("detect");
    if (devices) {
      device = devices.find((entry) => entry.mode === "ready") ?? devices[0];
      const status = $("status");
      status.classList.toggle("ok", device?.mode === "ready");
      status.querySelector("span")!.textContent = device ? `${device.name ?? device.serial} · ${MODES[device.mode]}` : "Kein Handy gefunden";
      $("hint").textContent = device ? (HINTS[device.mode] ?? (devices.length > 1 ? "Mehrere Handys angeschlossen: bitte nur eines." : ""))
        : "Nichts gefunden? Anderes Kabel oder USB-Anschluss probieren. Unter Windows ist manchmal der USB-Treiber des Herstellers nötig.";
      // Nur bei einem neuen Gerät vorauswählen, damit die eigene Wahl stehen bleibt.
      const key = `${device?.serial}-${device?.name}`;
      if (device?.brand && key !== shown) {
        shown = key;
        options(brand, Object.keys(catalog), device.brand);
        options(model, catalog[device.brand] ?? [], device.name);
      }
      const facts = device?.mode === "ready" ? [["Modellnummer", device.model], ["Android", device.android], ["Sicherheitsstand", device.patch], ["Build", device.build]] : [];
      $("facts").replaceChildren(...facts.flatMap(([name, value]) => {
        const dt = document.createElement("dt"), dd = document.createElement("dd");
        dt.textContent = name!;
        dd.textContent = value || "unbekannt";
        return [dt, dd];
      }));
    }
  } catch (error) {
    say((error as Error).message);
  }
  update();
  setTimeout(poll, 2500);
}

function say(text: string) {
  $("message").textContent = text;
  $("message").hidden = !text;
}

async function work(task: () => Promise<string>) {
  working = true;
  say("");
  $("work").hidden = false;
  $<HTMLProgressElement>("bar").removeAttribute("value");
  $("file").textContent = "Läuft …";
  update();
  try {
    say(await task());
  } catch (error) {
    say(`Das hat nicht geklappt:\n${(error as Error).message}`);
  }
  working = false;
  $("work").hidden = true;
  update();
}

const act = (id: string, task: (serial: string) => Promise<string>) => {
  $(id).onclick = () => device && void work(() => task(device!.serial));
};

act("backup", async (serial) => {
  const result = await repair.call("backup", serial, model.value || device?.name || "Handy");
  if (!result) return "";
  return [`${result.files.length} Dateien und ${result.contacts} Kontakte gesichert.`, `Ordner: ${result.target}`,
    result.failed.length ? `Achtung: ${result.failed.length} Dateien fehlen:\n${result.failed.slice(0, 10).join("\n")}` : "",
    result.contactsError ? "Achtung: Die Kontakte ließen sich nicht lesen. Bitte am Handy selbst exportieren." : ""].filter(Boolean).join("\n");
});
act("restore", async (serial) => {
  const result = await repair.call("restore", serial);
  if (!result) return "";
  return [`${result.restored} Dateien zurückgespielt.`, result.failed.length ? `${result.failed.length} Dateien schlugen fehl.` : "",
    result.contacts ? "Kontakte liegen unter Download/Kontakte.vcf. Bitte in der Kontakte-App importieren." : ""].filter(Boolean).join("\n");
});
act("reset", async (serial) => {
  const result = await repair.call("reset", serial);
  if (!result) return "";
  if (result.status === "nobackup") return "Bitte zuerst unter „Daten sichern“ eine vollständige Sicherung machen.";
  if (result.status === "started") return "Das Handy wird zurückgesetzt. Danach neu einrichten und unter „Zurückspielen“ weitermachen.";
  if (result.status === "accounts") {
    return ["Fast geschafft. Bitte am Handy zuerst entfernen und dann erneut klicken:", ...result.accounts,
      result.users > 1 ? "Weitere Benutzer oder Profile (Einstellungen → Nutzer)" : ""].filter(Boolean).join("\n");
  }
  return `Dieses Handy lässt den Reset vom PC nicht zu. Nutze den Weg „Von Hand“ darunter.\nMeldung: ${result.reason.slice(0, 300)}`;
});
act("updates", async (serial) => (await repair.call("updates", serial), "Schau auf das Handy."));
act("recovery", async (serial) => (await repair.call("recovery", serial), "Das Handy startet neu."));
act("copy", async (serial) => ((await repair.call("copyFirmware", serial)) ? "Kopiert. Jetzt am Handy *#*#682#*#* wählen." : ""));
act("sideload", async (serial) => ((await repair.call("sideload", serial)) ? "Übertragen. Folge den Anzeigen am Handy." : ""));

repair.onProgress((done, total, name) => {
  const bar = $<HTMLProgressElement>("bar");
  bar.max = total || 1;
  bar.value = done;
  $("file").textContent = `${done} von ${total} ${name}`;
});

for (const button of all("nav button")) button.onclick = () => {
  for (const other of all("nav button")) other.classList.toggle("selected", other === button);
  for (const section of all("[data-section]")) section.hidden = section.dataset.section !== button.dataset.page;
  say("");
};
for (const button of all("[data-link]")) button.onclick = () => void repair.call("link", button.dataset.link);
brand.onchange = () => { options(model, catalog[brand.value] ?? []); update(); };

/** Neue Fassungen lädt die App im Hintergrund; eingespielt werden sie beim Beenden oder auf Knopfdruck. */
let later = "";
async function checkUpdate(asked = false) {
  const label = $("version");
  if (asked) label.textContent = "Suche Updates …";
  const { current, version, offline } = await repair.call("checkUpdate");
  label.textContent = version ? `Version ${version} ist bereit` : offline && asked ? "Keine Verbindung" : asked ? `Version ${current} ist aktuell` : `Version ${current}`;
  if (!version || (version === later && !asked)) return;
  $("updateText").textContent = `Version ${version} ist geladen und wird beim Beenden eingespielt.`;
  $("update").hidden = false;
  $("updateLater").onclick = () => {
    later = version;
    $("update").hidden = true;
  };
  $("updateInstall").onclick = () =>
    void work(async () => {
      const result = await repair.call("installUpdate");
      if (result === "restart") return "Das Update wird installiert. Smart Repair startet gleich neu.";
      $("update").hidden = true;
      return "Kein Update mehr verfügbar.";
    });
}

async function start() {
  const info = await repair.call("info");
  catalog = info.catalog;
  options(brand, Object.keys(catalog));
  options(model, []);
  $("setup").hidden = info.ready;
  $("install").onclick = () => void work(async () => {
    await repair.call("installTools");
    $("setup").hidden = true;
    return "Eingerichtet. Schließe jetzt dein Handy an.";
  });
  void poll();
  $("version").onclick = () => void checkUpdate(true);
  void checkUpdate();
  setInterval(() => void checkUpdate(), 3600000);
}
void start();
