"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const UNIFIED_DATA_DIR_NAME = "antigravity-star-suite";

function canonicalPath(p) {
  const resolved = path.resolve(String(p || ""));
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

/**
 * 解析 Antigravity 官方数据根目录（默认 ~/.gemini/antigravity）。
 */
function resolveAgyAppDataDir(appDataDir, opts = {}) {
  if (typeof appDataDir === "string" && appDataDir.trim()) {
    return path.resolve(appDataDir.trim());
  }
  const hasExplicitHome = typeof opts.homeDir === "string" && opts.homeDir.trim().length > 0;
  const env = opts.env || (hasExplicitHome ? null : process.env);
  if (env && typeof env.ANTIGRAVITY_APP_DATA_DIR === "string" && env.ANTIGRAVITY_APP_DATA_DIR.trim()) {
    return path.resolve(env.ANTIGRAVITY_APP_DATA_DIR.trim());
  }
  const home = hasExplicitHome ? opts.homeDir.trim() : os.homedir();
  return path.join(home, ".gemini", "antigravity");
}

/**
 * 解析统一收口后的插件数据目录（须与 plugin.json 的 name 一致，防止宿主启动清理）：
 * <ANTIGRAVITY_APP_DATA_DIR>/plugin_data/antigravity-star-suite
 */
function resolveUnifiedDataDir(opts = {}) {
  if (typeof opts.dataDir === "string" && opts.dataDir.trim()) {
    return path.resolve(opts.dataDir.trim());
  }
  const hasExplicitHome = typeof opts.homeDir === "string" && opts.homeDir.trim().length > 0;
  const env = opts.env || (hasExplicitHome ? null : process.env);
  if (env && typeof env.MAOMAO_WALLPAPER_DATA_DIR === "string" && env.MAOMAO_WALLPAPER_DATA_DIR.trim()) {
    return path.resolve(env.MAOMAO_WALLPAPER_DATA_DIR.trim());
  }
  return path.join(resolveAgyAppDataDir(opts.appDataDir, opts), "plugin_data", UNIFIED_DATA_DIR_NAME);
}

function getSettingsFilePath(opts = {}) {
  const env = opts.env || process.env;
  if (!opts.ignoreEnv && env?.DREAM_SKIN_SETTINGS_FILE) return path.resolve(env.DREAM_SKIN_SETTINGS_FILE);
  return path.join(resolveUnifiedDataDir(opts), "settings.json");
}

function getWidgetSettingsFilePath(opts = {}) {
  const env = opts.env || process.env;
  if (!opts.ignoreEnv && env?.CAT_WIDGET_SETTINGS_FILE) return path.resolve(env.CAT_WIDGET_SETTINGS_FILE);
  return path.join(resolveUnifiedDataDir(opts), "widget-settings.json");
}

function getWidgetUsageFilePath(opts = {}) {
  return path.join(resolveUnifiedDataDir(opts), "widget-usage-v2.json");
}

function getHostStateFilePath(opts = {}) {
  return path.join(resolveUnifiedDataDir(opts), "host-state.json");
}

function getSidecarLockFilePath(opts = {}) {
  return path.join(resolveUnifiedDataDir(opts), "sidecar.pid.json");
}

function getI18nOverrideFilePath(opts = {}) {
  return path.join(resolveUnifiedDataDir(opts), "i18n-override.json");
}

function getQuotaCacheFilePath(opts = {}) {
  return path.join(resolveUnifiedDataDir(opts), "quota-cache.json");
}

function getSubagentArchivesDir(opts = {}) {
  return path.join(resolveUnifiedDataDir(opts), "subagent-archives");
}

function getStartupLogFilePath(opts = {}) {
  return path.join(resolveUnifiedDataDir(opts), "startup.log");
}

function getTelemetryIndexFilePath(opts = {}) {
  return path.join(resolveUnifiedDataDir(opts), "telemetry-meta-v2.json");
}

function getTelemetryEventsIndexFilePath(opts = {}) {
  return path.join(resolveUnifiedDataDir(opts), "telemetry-events-v2.json");
}

function getLegacyDataDirs(opts = {}) {
  const home = typeof opts.homeDir === "string" && opts.homeDir.trim() ? opts.homeDir.trim() : os.homedir();
  const agyAppDir = resolveAgyAppDataDir(opts.appDataDir, opts);
  return {
    maomaoWallpaperDir: path.join(agyAppDir, "plugin_data", "maomao-wallpaper"),
    dreamSkinDir: path.join(home, ".antigravity-dream-skin"),
    catWidgetDir: path.join(home, ".antigravity-cat-widget"),
  };
}

function copyFileAtomicVerified(src, dst) {
  const srcStat = fs.statSync(src);
  if (!srcStat.isFile()) return { copied: false, reason: "not_file" };
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  const tmp = `${dst}.mig-${process.pid}-${Date.now()}.tmp`;
  try {
    fs.copyFileSync(src, tmp);
    const tmpStat = fs.statSync(tmp);
    if (tmpStat.size !== srcStat.size) {
      throw new Error(`迁移校验大小不一致：${path.basename(src)} (${tmpStat.size} != ${srcStat.size})`);
    }
    if (dst.endsWith(".json")) {
      // 若源文件本身是合法 JSON，确保目标也完整可读；损坏 JSON 则保留原字节由上层降级恢复
      let srcValidJson = false;
      try {
        JSON.parse(fs.readFileSync(src, "utf8"));
        srcValidJson = true;
      } catch {}
      if (srcValidJson) {
        JSON.parse(fs.readFileSync(tmp, "utf8"));
      }
    }
    fs.renameSync(tmp, dst);
    const finalStat = fs.statSync(dst);
    if (finalStat.size !== srcStat.size) {
      throw new Error(`原子替换后校验失败：${path.basename(dst)}`);
    }
    return { copied: true, bytes: finalStat.size };
  } catch (err) {
    try { fs.unlinkSync(tmp); } catch {}
    throw err;
  }
}

function copyDirMergeVerified(srcDir, dstDir, migrated, errors, force) {
  if (!fs.existsSync(srcDir)) return;
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  fs.mkdirSync(dstDir, { recursive: true });
  for (const ent of entries) {
    const s = path.join(srcDir, ent.name);
    const d = path.join(dstDir, ent.name);
    if (ent.isDirectory()) {
      copyDirMergeVerified(s, d, migrated, errors, force);
    } else if (ent.isFile()) {
      if (!force && fs.existsSync(d)) continue;
      try {
        const res = copyFileAtomicVerified(s, d);
        if (res.copied) migrated.push({ from: s, to: d, bytes: res.bytes });
      } catch (err) {
        errors.push({ from: s, to: d, error: err.message });
      }
    }
  }
}

/**
 * 将历史散落配置原子迁移至统一目录 <agyAppData>/plugin_data/maomao-wallpaper，
 * 全部校验通过后再按需彻底清理旧目录。具备完全幂等性与崩溃安全保障。
 */
function migrateLegacyStorage(opts = {}) {
  const targetDir = resolveUnifiedDataDir(opts);
  const targetCanon = canonicalPath(targetDir);
  const legacy = getLegacyDataDirs(opts);
  const deleteLegacy = opts.deleteLegacy !== false;
  const force = Boolean(opts.force);

  const existingLegacy = Object.values(legacy).filter((d) => {
    if (canonicalPath(d) === targetCanon) return false;
    try { return fs.existsSync(d); } catch { return false; }
  });

  if (existingLegacy.length === 0) {
    return {
      ok: true,
      alreadyClean: true,
      targetDir,
      migrated: [],
      deletedDirs: [],
      failedDeletes: [],
      errors: [],
    };
  }

  fs.mkdirSync(targetDir, { recursive: true });
  const migrated = [];
  const errors = [];

  // 优先迁移较新的 maomao-wallpaper 目录，再兜底迁移更早期的独立版目录（已存在目标不覆盖）
  const fileMappings = [
    [path.join(legacy.maomaoWallpaperDir, "settings.json"), path.join(targetDir, "settings.json")],
    [path.join(legacy.maomaoWallpaperDir, "host-state.json"), path.join(targetDir, "host-state.json")],
    [path.join(legacy.maomaoWallpaperDir, "i18n-override.json"), path.join(targetDir, "i18n-override.json")],
    [path.join(legacy.maomaoWallpaperDir, "quota-cache.json"), path.join(targetDir, "quota-cache.json")],
    [path.join(legacy.maomaoWallpaperDir, "widget-settings.json"), path.join(targetDir, "widget-settings.json")],
    [path.join(legacy.maomaoWallpaperDir, "widget-usage-v2.json"), path.join(targetDir, "widget-usage-v2.json")],
    [path.join(legacy.maomaoWallpaperDir, "startup.log"), path.join(targetDir, "startup.log")],
    [path.join(legacy.dreamSkinDir, "settings.json"), path.join(targetDir, "settings.json")],
    [path.join(legacy.dreamSkinDir, "host-state.json"), path.join(targetDir, "host-state.json")],
    [path.join(legacy.dreamSkinDir, "i18n-override.json"), path.join(targetDir, "i18n-override.json")],
    [path.join(legacy.dreamSkinDir, "startup.log"), path.join(targetDir, "startup.log")],
    [path.join(legacy.catWidgetDir, "settings.json"), path.join(targetDir, "widget-settings.json")],
    [path.join(legacy.catWidgetDir, "usage-v2.json"), path.join(targetDir, "widget-usage-v2.json")],
  ];

  for (const [src, dst] of fileMappings) {
    if (!fs.existsSync(src)) continue;
    if (!force && fs.existsSync(dst)) continue;
    try {
      const res = copyFileAtomicVerified(src, dst);
      if (res.copied) migrated.push({ from: src, to: dst, bytes: res.bytes });
    } catch (err) {
      errors.push({ from: src, to: dst, error: err.message });
    }
  }

  // 合并迁移历史子智能体归档目录
  const oldArchives = path.join(legacy.maomaoWallpaperDir, "subagent-archives");
  if (fs.existsSync(oldArchives)) {
    copyDirMergeVerified(oldArchives, path.join(targetDir, "subagent-archives"), migrated, errors, force);
  }

  // 二次完整性校验：所有迁移目标必须存在且字节数一致，任意失败则中止删除旧目录
  for (const item of migrated) {
    try {
      const st = fs.statSync(item.to);
      if (!st.isFile() || st.size !== item.bytes) {
        errors.push({ from: item.from, to: item.to, error: "迁移目标复验失败" });
      }
    } catch (err) {
      errors.push({ from: item.from, to: item.to, error: err.message });
    }
  }

  const deletedDirs = [];
  const failedDeletes = [];
  if (deleteLegacy && errors.length === 0) {
    for (const dir of existingLegacy) {
      try {
        fs.rmSync(dir, { recursive: true, force: true, maxRetries: 4, retryDelay: 80 });
        if (!fs.existsSync(dir)) {
          deletedDirs.push(dir);
        } else {
          failedDeletes.push({ dir, error: "目录删除后仍存在" });
        }
      } catch (err) {
        failedDeletes.push({ dir, error: err.message });
      }
    }
  }

  return {
    ok: errors.length === 0,
    alreadyClean: false,
    targetDir,
    migrated,
    deletedDirs,
    failedDeletes,
    errors,
  };
}

module.exports = {
  UNIFIED_DATA_DIR_NAME,
  canonicalPath,
  resolveAgyAppDataDir,
  resolveUnifiedDataDir,
  getSettingsFilePath,
  getWidgetSettingsFilePath,
  getWidgetUsageFilePath,
  getHostStateFilePath,
  getSidecarLockFilePath,
  getI18nOverrideFilePath,
  getQuotaCacheFilePath,
  getSubagentArchivesDir,
  getStartupLogFilePath,
  getTelemetryIndexFilePath,
  getTelemetryEventsIndexFilePath,
  getLegacyDataDirs,
  migrateLegacyStorage,
};
