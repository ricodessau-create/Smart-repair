/** Werksreset vom PC: Hilfs-App als Geräteverwalter einsetzen und löschen lassen. */
import type { Run } from "./adb";

const PACKAGE = "de.ricodessau.reset";
const ADMIN = `${PACKAGE}/.Admin`;

export type ResetResult =
  | { status: "started" }
  | { status: "accounts"; accounts: string[]; users: number }
  | { status: "refused"; reason: string };

/** `dumpsys account` listet jedes Konto als `Account {name=…, type=…}`. */
export function parseAccounts(output: string): string[] {
  const found = [...output.matchAll(/Account \{name=(.*?), type=([^}]+)\}/g)].map((match) => `${match[1]} (${match[2]})`);
  return [...new Set(found)];
}

export const countUsers = (output: string) => [...output.matchAll(/UserInfo\{/g)].length;

export async function resetFromPc(run: Run, serial: string, apk: string): Promise<ResetResult> {
  const adb = (...args: string[]) => run("adb", ["-s", serial, ...args]);
  // Android erlaubt den Geräteverwalter nur ohne Konten und ohne weitere Benutzer.
  const accounts = parseAccounts(await adb("shell", "dumpsys account"));
  const users = countUsers(await adb("shell", "pm list users"));
  if (accounts.length || users > 1) {
    await adb("shell", "am start -a android.settings.SYNC_SETTINGS").catch(() => "");
    return { status: "accounts", accounts, users };
  }

  const remove = async () => {
    await adb("shell", `dpm remove-active-admin ${ADMIN}`).catch(() => "");
    await adb("uninstall", PACKAGE).catch(() => "");
  };
  let started = false;
  try {
    await adb("install", "-r", "-t", apk);
    const owner = await adb("shell", `dpm set-device-owner ${ADMIN}`);
    if (!owner.includes("Success")) return { status: "refused", reason: owner.trim() };
    // Ab hier kann die Verbindung jederzeit abreißen, weil das Handy löscht.
    started = true;
    const answer = await adb("shell", `am broadcast -n ${PACKAGE}/.Wipe`);
    if (answer.includes('data="OK"')) return { status: "started" };
    started = false;
    return { status: "refused", reason: answer.trim() };
  } catch (error) {
    const reason = (error as Error).message;
    // Gerät plötzlich weg: Der Neustart zum Löschen läuft bereits.
    if (started && /device (offline|not found|'.*' not found)|closed/i.test(reason)) return { status: "started" };
    started = false;
    return { status: "refused", reason };
  } finally {
    // Bei Ablehnung nichts auf dem Handy zurücklassen.
    if (!started) await remove();
  }
}
