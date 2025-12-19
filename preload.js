const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("api", {
    selectFolder: () => ipcRenderer.invoke("select-folder"),
    start: cfg => ipcRenderer.invoke("start", cfg),
    pause: () => ipcRenderer.invoke("pause"),
    resume: () => ipcRenderer.invoke("resume"),
    cancel: () => ipcRenderer.invoke("cancel"),
    onLog: cb => ipcRenderer.on("log", (_, m) => cb(m)),
    onProgress: cb => ipcRenderer.on("progress", (_, d) => cb(d))
});
