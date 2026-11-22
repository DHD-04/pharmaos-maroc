const { app, BrowserWindow, session } = require("electron");
const path = require("node:path");
app.enableSandbox();
app.whenReady().then(() => {
  const url = process.env.PHARMAOS_URL || "http://127.0.0.1:4310";
  const parsed = new URL(url);
  if (
    parsed.protocol !== "https:" &&
    !(
      parsed.protocol === "http:" &&
      ["127.0.0.1", "localhost"].includes(parsed.hostname)
    )
  )
    throw new Error("HTTPS requis hors de la boucle locale");
  session.defaultSession.setPermissionRequestHandler(
    (_wc, _permission, callback) => callback(false),
  );
  const win = new BrowserWindow({
    width: 1440,
    height: 950,
    minWidth: 1000,
    minHeight: 720,
    title: "PharmaOS Maroc",
    backgroundColor: "#f4f7fa",
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
    },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e, target) => {
    if (new URL(target).origin !== parsed.origin) e.preventDefault();
  });
  win
    .loadURL(url)
    .catch(() => win.loadFile(path.join(__dirname, "offline.html")));
});
app.on("window-all-closed", () => app.quit());
