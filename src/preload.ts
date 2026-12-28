import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("repair", {
  call: (name: string, ...args: unknown[]) => ipcRenderer.invoke(name, ...args),
  onProgress: (listener: (done: number, total: number, name: string) => void) =>
    ipcRenderer.on("progress", (_, done, total, name) => listener(done, total, name)),
});
