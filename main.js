const { app, BrowserWindow, dialog, ipcMain } = require("electron");
const path = require("path");
const engine = require("./zipEngine");

function createWindow() {
    const win = new BrowserWindow({
        width: 720,
        height: 620,
        webPreferences: {
            preload: path.join(__dirname, "preload.js")
        }
    });

    win.loadFile("ui/index.html");
}

ipcMain.handle("select-folder", async () => {
    const r = await dialog.showOpenDialog({ properties: ["openDirectory"] });
    return r.filePaths[0];
});

ipcMain.handle("start", async (e, cfg) => {
    await engine.splitZip({
        ...cfg,
        onLog: m => e.sender.send("log", m),
        onProgress: p => e.sender.send("progress", p)
    });
});

ipcMain.handle("pause", () => engine.pause());
ipcMain.handle("resume", () => engine.resume());
ipcMain.handle("cancel", () => engine.cancel());

app.whenReady().then(createWindow);
