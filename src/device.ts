/** Erkennt angeschlossene Handys und ihren Software-Stand. */
import type { Run } from "./adb";
import { identify } from "./catalog";

export type Mode = "ready" | "unauthorized" | "recovery" | "sideload" | "fastboot" | "offline";

export type Device = {
  serial: string;
  mode: Mode;
  brand?: string;
  name?: string;
  model?: string;
  android?: string;
  patch?: string;
  build?: string;
};

export function parseAdbDevices(output: string): Array<{ serial: string; mode: Mode }> {
  const modes: Record<string, Mode> = { device: "ready", unauthorized: "unauthorized", recovery: "recovery", sideload: "sideload", offline: "offline" };
  return output.split(/\r?\n/).slice(1).flatMap((line) => {
    const [serial, state] = line.trim().split(/\s+/);
    return serial && state && modes[state] ? [{ serial, mode: modes[state] }] : [];
  });
}

export function parseProps(output: string): Record<string, string> {
  const props: Record<string, string> = {};
  for (const match of output.matchAll(/^\[([^\]]+)\]: \[(.*)\]\r?$/gm)) props[match[1]] = match[2];
  return props;
}

export async function detect(run: Run): Promise<Device[]> {
  const found: Device[] = [];
  for (const entry of parseAdbDevices(await run("adb", ["devices"]))) {
    if (entry.mode !== "ready") {
      found.push(entry);
      continue;
    }
    const props = parseProps(await run("adb", ["-s", entry.serial, "shell", "getprop"]));
    const model = props["ro.product.model"] ?? "";
    found.push({
      ...entry,
      ...identify(props["ro.product.manufacturer"] ?? "", model),
      model,
      android: props["ro.build.version.release"],
      patch: props["ro.build.version.security_patch"],
      build: props["ro.build.display.id"],
    });
  }
  const fastboot = await run("fastboot", ["devices"]).catch(() => "");
  for (const line of fastboot.split(/\r?\n/)) {
    const [serial, state] = line.trim().split(/\s+/);
    if (serial && state === "fastboot") found.push({ serial, mode: "fastboot" });
  }
  return found;
}
