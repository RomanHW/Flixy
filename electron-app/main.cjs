const { app, BrowserWindow, dialog } = require("electron");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");

let serverProcess;
let mainWindow;
let serverPort;
const productionUrl = process.env.FLIXY_WEB_URL || "https://flixy-nine.vercel.app";

function getServerDirectory() {
  return app.isPackaged
    ? path.join(process.resourcesPath, "server")
    : path.resolve(__dirname, "..", ".next", "standalone");
}

function reservePort() {
  return new Promise((resolve, reject) => {
    const listener = net.createServer();
    listener.once("error", reject);
    listener.listen(0, "127.0.0.1", () => {
      const address = listener.address();
      if (!address || typeof address === "string") {
        listener.close();
        reject(new Error("Could not reserve a local port for Flixy."));
        return;
      }

      listener.close((error) => {
        if (error) reject(error);
        else resolve(address.port);
      });
    });
  });
}

function getSavedPort() {
  const portFile = path.join(app.getPath("userData"), "server-port");
  if (!fs.existsSync(portFile)) return null;
  const port = Number(fs.readFileSync(portFile, "utf8"));
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new Error("Flixy's saved local port is invalid. Remove the server-port file from the app data folder and restart.");
  }
  return port;
}

function savePort(port) {
  const portFile = path.join(app.getPath("userData"), "server-port");
  fs.mkdirSync(path.dirname(portFile), { recursive: true });
  fs.writeFileSync(portFile, String(port));
}

function launchServer(port) {
  const serverDirectory = getServerDirectory();
  const serverPath = path.join(serverDirectory, "server.js");
  if (!fs.existsSync(serverPath)) {
    throw new Error(`The bundled Flixy server is missing: ${serverPath}`);
  }

  const child = spawn(process.execPath, [serverPath], {
    cwd: serverDirectory,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      HOSTNAME: "127.0.0.1",
      NODE_PATH: path.join(serverDirectory, app.isPackaged ? "runtime_modules" : "node_modules"),
      NODE_ENV: "production",
      PORT: String(port),
    },
    stdio: ["ignore", "ignore", "pipe"],
    windowsHide: true,
  });

  let output = "";
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk) => {
    output = `${output}${chunk}`.slice(-4000);
  });

  return { child, getOutput: () => output };
}

function waitForServer(port, child, getOutput) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let startupTimeout;
    const deadline = Date.now() + 45000;

    const finish = (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(startupTimeout);
      if (error) reject(error);
      else resolve();
    };

    child.once("error", (error) => finish(error));
    child.once("exit", (code, signal) => {
      finish(new Error(`Flixy server exited (${signal || code}). ${getOutput()}`));
    });

    const attempt = () => {
      if (settled) return;
      const request = http.get(`http://127.0.0.1:${port}/`, (response) => {
        response.resume();
        if (response.statusCode >= 500) {
          finish(new Error(`Flixy server returned HTTP ${response.statusCode}. ${getOutput()}`));
        } else {
          finish();
        }
      });

      request.setTimeout(2000, () => request.destroy(new Error("Flixy server readiness check timed out.")));
      request.once("error", (error) => {
        if (Date.now() >= deadline) {
          finish(new Error(`Flixy server did not start: ${error.message}. ${getOutput()}`));
        } else {
          setTimeout(attempt, 250);
        }
      });
    };

    attempt();
    startupTimeout = setTimeout(() => {
      finish(new Error(`Flixy server startup exceeded 45 seconds. ${getOutput()}`));
    }, 45000);
  });
}

async function createWindow(url) {
  mainWindow = new BrowserWindow({
    title: "Flixy",
    width: 1440,
    height: 960,
    minWidth: 375,
    minHeight: 600,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  await mainWindow.loadURL(url);
}

async function startApplication() {
  if (app.isPackaged) {
    await createWindow(productionUrl);
    return;
  }

  const savedPort = getSavedPort();
  serverPort = savedPort || await reservePort();
  const launched = launchServer(serverPort);
  serverProcess = launched.child;
  await waitForServer(serverPort, launched.child, launched.getOutput);
  if (!savedPort) savePort(serverPort);
  await createWindow(`http://127.0.0.1:${serverPort}`);
}

const hasSingleInstance = app.requestSingleInstanceLock();
if (!hasSingleInstance) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(startApplication).catch((error) => {
    dialog.showErrorBox("Flixy couldn't start", error instanceof Error ? error.message : String(error));
    app.quit();
  });

  app.on("activate", () => {
    if (mainWindow || (!app.isPackaged && (!serverProcess || !serverPort))) return;
    const url = app.isPackaged ? productionUrl : `http://127.0.0.1:${serverPort}`;
    createWindow(url).catch((error) => {
      dialog.showErrorBox("Flixy couldn't open", error instanceof Error ? error.message : String(error));
      app.quit();
    });
  });

  app.on("before-quit", () => {
    if (serverProcess && !serverProcess.killed) serverProcess.kill();
  });

  app.on("window-all-closed", () => {
    app.quit();
  });
}
