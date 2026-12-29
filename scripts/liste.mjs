// Trägt Smart Repair mit Prüfsumme in liste.json der Homepage ein; andere Downloads bleiben stehen.
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const [folder, version] = process.argv.slice(2);
const datei = "RicoDessau-Smart-Repair-Windows-Setup.exe";
const sha256 = createHash("sha256").update(await readFile(join(folder, datei))).digest("hex");
const list = join(folder, "liste.json");
const others = JSON.parse(await readFile(list, "utf8")).filter((item) => item.app !== "smart-repair");
const eintrag = {
  app: "smart-repair",
  system: "win",
  titel: "RicoDessau Smart Repair für Windows (Beta)",
  kategorie: "Windows 10/11",
  version,
  datum: new Date().toISOString().slice(0, 10),
  datei,
  sha256,
  beschreibung: "Rettet Bilder, Videos und Kontakte von Android-Handys (Nothing, Samsung, Honor und weitere), hilft beim Werksreset und bei der Neuinstallation. Setup starten. Falls Windows warnt: „Weitere Informationen“, dann „Trotzdem ausführen“. Beim ersten Start lädt das Programm Googles Platform-Tools nach. Kostenlos, nicht quelloffen.",
};
await writeFile(list, JSON.stringify([eintrag, ...others], null, 2) + "\n");
