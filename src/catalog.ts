/** Marken und Modelle für die Auswahlfelder sowie die Zuordnung der Modellnummern. */
export const CATALOG: Record<string, string[]> = {
  Nothing: ["Phone (1)", "Phone (2)", "Phone (2a)", "Phone (2a) Plus", "Phone (3)", "Phone (3a)", "Phone (3a) Pro",
    "Phone (3a) Lite", "Phone (4a)", "Phone (4a) Pro", "CMF Phone 1", "CMF Phone 2 Pro"],
  Samsung: ["Galaxy S20 FE 5G", "Galaxy S21", "Galaxy S21+", "Galaxy S21 Ultra", "Galaxy S21 FE", "Galaxy S22", "Galaxy S22+",
    "Galaxy S22 Ultra", "Galaxy S23", "Galaxy S23+", "Galaxy S23 Ultra", "Galaxy S23 FE", "Galaxy S24", "Galaxy S24+",
    "Galaxy S24 Ultra", "Galaxy S24 FE", "Galaxy S25", "Galaxy S25+", "Galaxy S25 Ultra", "Galaxy S25 Edge", "Galaxy S26",
    "Galaxy S26+", "Galaxy S26 Ultra", "Galaxy Z Flip / Fold", "Galaxy A-Serie"],
  Honor: ["Honor 90", "Honor 200", "Honor 200 Pro", "Honor 400", "Honor 400 Pro", "Magic5 Lite", "Magic6 Lite",
    "Magic6 Pro", "Magic7 Lite", "Magic7 Pro", "X-Serie"],
  Google: ["Pixel 6", "Pixel 6a", "Pixel 7", "Pixel 7a", "Pixel 8", "Pixel 8a", "Pixel 9", "Pixel 9a", "Pixel 10"],
  Xiaomi: ["Xiaomi", "Redmi", "POCO"],
  OnePlus: ["OnePlus"],
  Motorola: ["Motorola"],
  Sony: ["Xperia"],
  Oppo: ["Oppo"],
};

/** Modellnummern, die am Anfang von `ro.product.model` stehen. Längere zuerst prüfen. */
const CODES: Array<[string, string, string]> = [
  ["Nothing", "A063", "Phone (1)"], ["Nothing", "A065", "Phone (2)"], ["Nothing", "AIN065", "Phone (2)"],
  ["Nothing", "A142P", "Phone (2a) Plus"], ["Nothing", "A142", "Phone (2a)"], ["Nothing", "A059P", "Phone (3a) Pro"],
  ["Nothing", "A059", "Phone (3a)"], ["Nothing", "A024", "Phone (3)"], ["Nothing", "A015", "CMF Phone 1"],
  ["Samsung", "SM-G781", "Galaxy S20 FE 5G"], ["Samsung", "SM-G991", "Galaxy S21"], ["Samsung", "SM-G996", "Galaxy S21+"],
  ["Samsung", "SM-G998", "Galaxy S21 Ultra"], ["Samsung", "SM-G990", "Galaxy S21 FE"], ["Samsung", "SM-S901", "Galaxy S22"],
  ["Samsung", "SM-S906", "Galaxy S22+"], ["Samsung", "SM-S908", "Galaxy S22 Ultra"], ["Samsung", "SM-S911", "Galaxy S23"],
  ["Samsung", "SM-S916", "Galaxy S23+"], ["Samsung", "SM-S918", "Galaxy S23 Ultra"], ["Samsung", "SM-S711", "Galaxy S23 FE"],
  ["Samsung", "SM-S921", "Galaxy S24"], ["Samsung", "SM-S926", "Galaxy S24+"], ["Samsung", "SM-S928", "Galaxy S24 Ultra"],
  ["Samsung", "SM-S721", "Galaxy S24 FE"], ["Samsung", "SM-S931", "Galaxy S25"], ["Samsung", "SM-S936", "Galaxy S25+"],
  ["Samsung", "SM-S938", "Galaxy S25 Ultra"], ["Samsung", "SM-S937", "Galaxy S25 Edge"], ["Samsung", "SM-F", "Galaxy Z Flip / Fold"],
  ["Samsung", "SM-A", "Galaxy A-Serie"],
];

export function identify(manufacturer: string, model: string): { brand: string; name: string } {
  const lower = manufacturer.trim().toLowerCase();
  const brand = Object.keys(CATALOG).find((entry) => entry.toLowerCase() === lower)
    ?? (lower === "xiaomi" || lower === "redmi" || lower === "poco" ? "Xiaomi" : manufacturer.trim());
  const code = model.trim().toUpperCase();
  const hit = CODES.filter(([b, prefix]) => b === brand && code.startsWith(prefix))
    .sort((a, b) => b[1].length - a[1].length)[0];
  return { brand, name: hit?.[2] ?? model.trim() };
}
