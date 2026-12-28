/** Aufruf von adb und fastboot. Immer mit Argumentliste, nie über eine PC-Shell. */
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";

export type Tool = "adb" | "fastboot";
export type Run = (tool: Tool, args: string[]) => Promise<string>;

export const toolPath = (dir: string, tool: Tool) =>
  join(dir, "platform-tools", process.platform === "win32" ? `${tool}.exe` : tool);

export const toolsReady = (dir: string) => existsSync(toolPath(dir, "adb"));

export function runner(dir: string): Run {
  return (tool, args) =>
    new Promise((resolve, reject) => {
      execFile(toolPath(dir, tool), args, { maxBuffer: 64 * 1024 * 1024, windowsHide: true }, (error, stdout, stderr) => {
        if (error) reject(new Error((stderr || stdout || error.message).trim()));
        // fastboot schreibt seine Antworten auf stderr.
        else resolve(tool === "fastboot" ? stdout + stderr : stdout);
      });
    });
}

/** Googles Platform-Tools werden erst auf Wunsch und direkt von Google geladen. */
export const TOOLS_URL = "https://dl.google.com/android/repository/platform-tools-latest-windows.zip";
export const TERMS_URL = "https://developer.android.com/studio/terms";

export async function installTools(dir: string): Promise<void> {
  await mkdir(dir, { recursive: true });
  const reply = await fetch(TOOLS_URL);
  if (!reply.ok) throw new Error(`Download fehlgeschlagen (HTTP ${reply.status}).`);
  const zip = join(dir, "platform-tools.zip");
  await writeFile(zip, Buffer.from(await reply.arrayBuffer()));
  // Windows 10 und neuer bringen tar mit, das auch ZIP entpackt. Fester Pfad: kein fremdes tar aus dem PATH.
  const tar = process.platform === "win32" ? join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe") : "tar";
  await new Promise<void>((resolve, reject) =>
    execFile(tar, ["-xf", zip, "-C", dir], { windowsHide: true }, (error) => (error ? reject(error) : resolve())),
  );
  await rm(zip, { force: true });
}
