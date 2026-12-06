import { execFile, execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const REG_CACHE_TTL_MS = 60_000;
const PROC_CACHE_TTL_MS = 15_000;
let cachedRegInstall = { at: 0, value: "" };

/**
 * 移除 ELECTRON_RUN_AS_NODE，确保从 sidecar 启动的独立 Electron 挂件正常运行。
 */
export function buildWidgetSpawnEnv(baseEnv = process.env) {
  const env = { ...baseEnv };
  delete env.ELECTRON_RUN_AS_NODE;
  return env;
}

export function buildWidgetLaunchArgs({ silent = true, hideTray = true } = {}) {
  const args = [];
  if (silent) args.push("--background");
  args.push(hideTray ? "--no-tray" : "--tray");
  return args;
}

function readWindowsWidgetInstallPath() {
  if (process.platform !== "win32") return "";
  const now = Date.now();
  if (cachedRegInstall.at > 0 && now - cachedRegInstall.at < REG_CACHE_TTL_MS) {
    return cachedRegInstall.value;
  }
  let val = "";
  try {
    const out = execFileSync(
      "reg.exe",
      ["query", "HKCU\\Software\\AntigravityStarSuite\\Widget", "/v", "InstallPath"],
      { encoding: "utf8", windowsHide: true, timeout: 1500 }
    );
    const match = /InstallPath\s+REG_\w+\s+(.+)/i.exec(out);
    val = match ? match[1].trim() : "";
  } catch {
    val = "";
  }
  cachedRegInstall = { at: now, value: val };
  return val;
}

export function resolveWidgetTarget({
  configuredPath = "",
  localAppData = process.env.LOCALAPPDATA || "",
  repoRoot = "",
  registryInstallPath,
} = {}) {
  const candidates = [];
  if (configuredPath && typeof configuredPath === "string") candidates.push(path.resolve(configuredPath));
  const regDir = registryInstallPath !== undefined ? registryInstallPath : readWindowsWidgetInstallPath();
  if (regDir) candidates.push(path.join(regDir, "StarWidget.exe"));
  if (localAppData) candidates.push(path.join(localAppData, "Programs", "AntigravityStarSuite", "Widget", "StarWidget.exe"));

  for (const exePath of candidates) {
    try {
      if (exePath && fs.existsSync(exePath) && fs.statSync(exePath).isFile()) {
        return { kind: "exe", command: exePath, argsPrefix: [], cwd: path.dirname(exePath) };
      }
    } catch {}
  }

  if (repoRoot) {
    const entry = path.join(repoRoot, "Antigravity-Cat-Widget", "src", "main", "index.cjs");
    const bundledElectron = path.join(repoRoot, "runtime", "electron-45.1.0", "electron.exe");
    const devElectron = path.join(repoRoot, "node_modules", "electron", "dist", "electron.exe");
    const electronExe = fs.existsSync(bundledElectron) ? bundledElectron : (fs.existsSync(devElectron) ? devElectron : "");
    if (electronExe && fs.existsSync(entry)) {
      return { kind: "electron-source", command: electronExe, argsPrefix: [entry], cwd: repoRoot };
    }
  }
  return null;
}

function isWidgetProcessRunningSync() {
  try {
    if (process.platform === "win32") {
      const out = execFileSync("tasklist.exe", ["/FI", "IMAGENAME eq StarWidget.exe", "/NH"], {
        encoding: "utf8",
        windowsHide: true,
        timeout: 1500,
      });
      return /StarWidget\.exe/i.test(out);
    }
    execFileSync("pgrep", ["-f", "Antigravity-Cat-Widget"], { stdio: "ignore", timeout: 1500 });
    return true;
  } catch {
    return false;
  }
}

function probeWidgetProcessRunningAsync(cb) {
  if (process.platform === "win32") {
    execFile("tasklist.exe", ["/FI", "IMAGENAME eq StarWidget.exe", "/NH"], { encoding: "utf8", windowsHide: true, timeout: 1500 }, (err, stdout) => {
      cb(!err && /StarWidget\.exe/i.test(String(stdout || "")));
    });
  } else {
    execFile("pgrep", ["-f", "Antigravity-Cat-Widget"], { timeout: 1500 }, (err) => cb(!err));
  }
}

function isRunningWithTrayOnWindows() {
  if (process.platform !== "win32") return false;
  try {
    const out = execFileSync(
      "powershell.exe",
      ["-NoProfile", "-Command", "(Get-CimInstance Win32_Process -Filter \"Name='StarWidget.exe'\" | Select-Object -ExpandProperty CommandLine) -join \"`n\""],
      { encoding: "utf8", windowsHide: true, timeout: 4000 }
    );
    return /(?:^|\s)--tray(?:\s|$)/i.test(out);
  } catch {
    return false;
  }
}

function targetSupportsLiveReload(target) {
  if (!target) return false;
  const entryPath = target.kind === "electron-source"
    ? target.argsPrefix[0]
    : path.join(target.cwd, "resources", "app", "Antigravity-Cat-Widget", "src", "main", "index.cjs");
  try {
    return fs.readFileSync(entryPath, "utf8").includes("--reload-settings");
  } catch {
    return false;
  }
}

async function waitForWidgetExit(timeoutMs = 2000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!isWidgetProcessRunningSync()) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  return !isWidgetProcessRunningSync();
}

export class WidgetSupervisor {
  constructor({ repoRoot = "", getConfiguredPath = () => "", getHideTray = () => true } = {}) {
    this.repoRoot = repoRoot;
    this.getConfiguredPath = getConfiguredPath;
    this.getHideTray = getHideTray;
    this.managedByPlugin = false;
    this.lastError = "";
    this.lastLaunchAt = 0;
    this._cachedLocate = { at: 0, key: "", value: null };
    this._cachedRunning = { at: 0, value: false, probing: false };
  }

  locate(force = false) {
    const cfgPath = String(this.getConfiguredPath() || "");
    const now = Date.now();
    if (!force && this._cachedLocate.at > 0 && this._cachedLocate.key === cfgPath && now - this._cachedLocate.at < REG_CACHE_TTL_MS) {
      return this._cachedLocate.value;
    }
    const value = resolveWidgetTarget({ configuredPath: cfgPath, repoRoot: this.repoRoot });
    this._cachedLocate = { at: now, key: cfgPath, value };
    return value;
  }

  #setRunningCache(val) {
    this._cachedRunning = { at: Date.now(), value: Boolean(val), probing: false };
  }

  #spawnTarget(target, extraArgs) {
    const child = spawn(target.command, [...target.argsPrefix, ...extraArgs], {
      cwd: target.cwd,
      env: buildWidgetSpawnEnv(process.env),
      detached: true,
      stdio: "ignore",
      windowsHide: false,
    });
    child.unref();
  }

  async ensureStarted({ silent = true, hideTray = this.getHideTray() } = {}) {
    const target = this.locate(true);
    if (!target) {
      this.lastError = "未找到 StarWidget.exe（请确认已安装星语桌宠挂件）";
      return { ok: false, reason: this.lastError };
    }
    if (isWidgetProcessRunningSync()) {
      this.#setRunningCache(true);
      if (hideTray && isRunningWithTrayOnWindows()) return this.restart({ silent, hideTray: true });
      this.lastError = "";
      return { ok: true, alreadyRunning: true };
    }
    const now = Date.now();
    if (now - this.lastLaunchAt < 2000) return { ok: true, throttled: true };
    try {
      this.#spawnTarget(target, buildWidgetLaunchArgs({ silent, hideTray }));
      this.managedByPlugin = true;
      this.lastLaunchAt = now;
      this.lastError = "";
      this.#setRunningCache(true);
      return { ok: true, started: true };
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : String(error);
      return { ok: false, reason: this.lastError };
    }
  }

  recall({ hideTray = this.getHideTray() } = {}) {
    const target = this.locate(true);
    if (!target) {
      this.lastError = "未找到 StarWidget.exe（请确认已安装星语桌宠挂件）";
      return { ok: false, reason: this.lastError };
    }
    try {
      this.#spawnTarget(target, buildWidgetLaunchArgs({ silent: false, hideTray }));
      this.managedByPlugin = true;
      this.lastError = "";
      this.#setRunningCache(true);
      return { ok: true };
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : String(error);
      return { ok: false, reason: this.lastError };
    }
  }

  async restart({ silent = true, hideTray = this.getHideTray() } = {}) {
    const target = this.locate(true);
    if (!target) {
      this.lastError = "未找到 StarWidget.exe（请确认已安装星语桌宠挂件）";
      return { ok: false, reason: this.lastError };
    }
    try {
      if (isWidgetProcessRunningSync()) {
        this.#spawnTarget(target, ["--quit"]);
        await waitForWidgetExit(2500);
      }
      this.#spawnTarget(target, buildWidgetLaunchArgs({ silent, hideTray }));
      this.managedByPlugin = true;
      this.lastLaunchAt = Date.now();
      this.lastError = "";
      this.#setRunningCache(true);
      return { ok: true, restarted: true };
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : String(error);
      return { ok: false, reason: this.lastError };
    }
  }

  async reloadSettings({ hideTray = this.getHideTray(), extraFlag = "" } = {}) {
    const target = this.locate();
    if (!target || !isWidgetProcessRunningSync()) return { ok: true, running: false };
    if (targetSupportsLiveReload(target)) {
      const args = [...buildWidgetLaunchArgs({ silent: true, hideTray }), "--reload-settings"];
      if (extraFlag) args.push(extraFlag);
      this.#spawnTarget(target, args);
      return { ok: true, liveReloaded: true };
    }
    return this.restart({ silent: true, hideTray });
  }

  quit() {
    const target = this.locate();
    if (!target || !isWidgetProcessRunningSync()) {
      this.managedByPlugin = false;
      this.#setRunningCache(false);
      return { ok: true, running: false };
    }
    try {
      this.#spawnTarget(target, ["--quit"]);
      this.managedByPlugin = false;
      this.lastError = "";
      this.#setRunningCache(false);
      return { ok: true };
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : String(error);
      return { ok: false, reason: this.lastError };
    }
  }

  /**
   * 零阻塞状态读取：缓存定位与异步刷新进程状态，避免在 GET /api/state 热路径同步拉起 reg.exe/tasklist.exe。
   */
  status() {
    const target = this.locate();
    if (!target) {
      this.#setRunningCache(false);
      return { available: false, kind: null, path: "", running: false, managedByPlugin: this.managedByPlugin, error: this.lastError };
    }
    const now = Date.now();
    if (!this._cachedRunning.probing && (this._cachedRunning.at === 0 || now - this._cachedRunning.at >= PROC_CACHE_TTL_MS)) {
      this._cachedRunning.probing = true;
      probeWidgetProcessRunningAsync((running) => {
        this._cachedRunning = { at: Date.now(), value: running, probing: false };
      });
    }
    return {
      available: true,
      kind: target.kind || null,
      path: target.command || "",
      running: this._cachedRunning.value,
      managedByPlugin: this.managedByPlugin,
      error: this.lastError,
    };
  }
}
