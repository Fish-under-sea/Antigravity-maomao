"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const { DreamSkinSettings } = require("../src/domain/settings.cjs");
const { HostController } = require("../src/domain/host-controller.cjs");
const { LocalMediaServer } = require("../src/domain/media-server.cjs");
const telemetryDb = require("../src/domain/telemetry-db.cjs");
const quotaBridge = require("../src/domain/quota-bridge.cjs");
const updater = require("../src/domain/plugin-updater.cjs");
const { isProtectedModelOrEffortText } = require("../src/host/modules/i18n-dict.cjs");

function encodeVarint(value) {
  let v = BigInt.asUintN(64, BigInt(value));
  const bytes = [];
  do {
    let byte = Number(v & 0x7fn);
    v >>= 7n;
    if (v !== 0n) byte |= 0x80;
    bytes.push(byte);
  } while (v !== 0n);
  return Buffer.from(bytes);
}
const pbVarint = (n, v) => Buffer.concat([encodeVarint((n << 3) | 0), encodeVarint(v)]);
const pbBytes = (n, b) => {
  const buf = Buffer.isBuffer(b) ? b : Buffer.from(b);
  return Buffer.concat([encodeVarint((n << 3) | 2), encodeVarint(buf.length), buf]);
};
const pbString = (n, s) => pbBytes(n, Buffer.from(String(s), "utf8"));
const pbTs = (ms) => {
  const s = Math.floor(ms / 1000);
  return Buffer.concat([pbVarint(1, s), pbVarint(2, Math.round((ms - s * 1000) * 1e6))]);
};

function makeMinimalConvDb(appDataDir, id, tsMs, outputTokens = 800) {
  const convDir = path.join(appDataDir, "conversations");
  fs.mkdirSync(convDir, { recursive: true });
  const dbPath = path.join(convDir, `${id}.db`);
  if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
  const db = new DatabaseSync(dbPath);
  try {
    db.exec(`
      CREATE TABLE gen_metadata (idx INTEGER PRIMARY KEY, data BLOB, size INTEGER DEFAULT 0);
      CREATE TABLE steps (idx INTEGER PRIMARY KEY, step_type INTEGER DEFAULT 0, status INTEGER DEFAULT 0, metadata BLOB, step_payload BLOB);
      CREATE TABLE trajectory_metadata_blob (id TEXT PRIMARY KEY DEFAULT 'main', data BLOB);
      CREATE TABLE parent_references (idx INTEGER PRIMARY KEY, data BLOB);
    `);
    const usage = Buffer.concat([pbVarint(2, 4000), pbVarint(3, outputTokens), pbVarint(5, 16000)]);
    const chat = Buffer.concat([
      pbVarint(3, 1537),
      pbBytes(4, usage),
      pbBytes(11, pbTs(800)),
      pbBytes(12, pbTs(4000)),
      pbBytes(20, Buffer.concat([pbString(1, "request_id"), pbString(2, `req-${id}`)])),
      pbString(21, "Gemini 4 Neon (High)"),
    ]);
    const gen = Buffer.concat([pbBytes(1, chat), pbBytes(2, encodeVarint(0))]);
    db.prepare("INSERT INTO gen_metadata (idx, data, size) VALUES (0, ?, ?)").run(gen, gen.length);
    db.prepare("INSERT INTO steps (idx, step_type, status, metadata, step_payload) VALUES (0, 14, 3, ?, NULL)").run(pbBytes(1, pbTs(tsMs)));
    db.prepare("INSERT INTO trajectory_metadata_blob (id, data) VALUES ('main', ?)").run(
      Buffer.concat([pbBytes(2, pbTs(tsMs)), pbString(6, id)])
    );
  } finally {
    db.close();
  }
  return dbPath;
}

// =========================================================================
// 1. Corruption & Crash Resilience (3-Year Operational Hazard)
// =========================================================================
test("moat: corrupted JSON files in settings, host-state, i18n-override, and quota-cache degrade gracefully without throwing", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "maomao-corrupt-"));
  try {
    const settingsFile = path.join(dir, "settings.json");
    const hostStateFile = path.join(dir, "host-state.json");
    const i18nFile = path.join(dir, "i18n-override.json");
    const quotaFile = path.join(dir, "quota-cache.json");

    fs.writeFileSync(settingsFile, "{broken\x00json", "utf8");
    fs.writeFileSync(hostStateFile, "not-valid-json", "utf8");
    fs.writeFileSync(i18nFile, "[1,2,3]", "utf8");
    fs.writeFileSync(quotaFile, "{\"groups\":", "utf8");

    const settings = new DreamSkinSettings(settingsFile);
    assert.equal(settings.get("enabled"), false);
    assert.equal(settings.get("mediaType"), "preset");
    settings.update({ opacity: 77 });
    assert.equal(new DreamSkinSettings(settingsFile).get("opacity"), 77);

    assert.deepEqual(updater.loadI18nOverrideDict(i18nFile), {});

    const offlineQuota = await quotaBridge.readQuotaSnapshot({
      discover: async () => null,
      cacheFile: quotaFile,
    });
    assert.equal(offlineQuota.online, false);
    assert.deepEqual(offlineQuota.groups, []);

    const hc = new HostController(
      { payload: (c) => ({ ...c, image: "data:image/png;base64,AA==" }) },
      () => {},
      { hostStateFile, discover: async () => null }
    );
    assert.equal(hc.lastHostBuild, "");
    await hc.stop();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// =========================================================================
// 2. Concurrency & Reentrancy Moat (HostController Burst Updates)
// =========================================================================
test("moat: HostController serializes rapid concurrent update() + tick() bursts without overlapping applies", async () => {
  let inFlightApply = 0;
  let maxConcurrentApply = 0;
  const appliedOpacities = [];
  let state = { ready: "complete", themed: false, owner: "", rev: 0, stale: false };

  const client = {
    closed: false,
    async evaluate(expr) {
      if (expr.startsWith("({ready:")) return { ...state };
      if (expr.startsWith("(async function installTheme")) {
        inFlightApply++;
        maxConcurrentApply = Math.max(maxConcurrentApply, inFlightApply);
        const payload = JSON.parse(expr.slice(expr.lastIndexOf(")({") + 2, -1));
        await new Promise((r) => setTimeout(r, 8));
        appliedOpacities.push(payload.opacity);
        state = { ready: "complete", themed: true, owner: payload.owner, rev: 27, stale: false, mediaHealthy: true };
        inFlightApply--;
        return { applied: true };
      }
      return true;
    },
    close() { this.closed = true; },
  };

  const hc = new HostController(
    { payload: (c) => ({ ...c, image: "data:image/png;base64,AA==" }) },
    () => {},
    {
      owner: "burst-owner",
      discover: async () => ({ target: { webSocketDebuggerUrl: "ws://127.0.0.1:1/test" } }),
      createClient: () => client,
    }
  );

  await Promise.all([
    hc.update({ enabled: true, opacity: 30 }),
    hc.update({ enabled: true, opacity: 45 }),
    hc.tick(),
    hc.update({ enabled: true, opacity: 60 }),
    hc.update({ enabled: true, opacity: 85 }),
  ]);

  assert.equal(maxConcurrentApply, 1, "installTheme must NEVER overlap concurrently");
  assert.equal(appliedOpacities.at(-1), 85, "final queued setting must win");
  await hc.stop();
});

// =========================================================================
// 3. 10x Scale Multi-DB + Large Transcript Telemetry Moat
// =========================================================================
test("moat: telemetry-db handles 40 conversations + large transcript accurately and invalidates cleanly on mutation", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "maomao-scale-"));
  try {
    telemetryDb.clearTelemetryCaches();
    const baseMs = new Date(2026, 10, 26, 12, 0, 0).getTime();
    for (let i = 0; i < 40; i++) {
      makeMinimalConvDb(dir, `conv-scale-${String(i).padStart(3, "0")}`, baseMs - i * 60_000, 500 + i * 10);
    }
    // Create a large 2MB transcript for conv-scale-000
    const logDir = path.join(dir, "brain", "conv-scale-000", ".system_generated", "logs");
    fs.mkdirSync(logDir, { recursive: true });
    const bigLine = JSON.stringify({ step_index: 1, type: "PLANNER_RESPONSE", content: "x".repeat(4000) });
    const lines = [JSON.stringify({ step_index: 0, type: "USER_INPUT", content: "hello" })];
    for (let i = 0; i < 500; i++) lines.push(bigLine);
    fs.writeFileSync(path.join(logDir, "transcript.jsonl"), lines.join("\n") + "\n", "utf8");

    const stats = telemetryDb.getTrajectoryCacheStats(dir, { force: true });
    assert.equal(stats.conversationCount, 40);

    const dash1 = telemetryDb.getUsageDashboard(dir, { range: "all", now: baseMs + 60_000, force: true, includeRequests: false, includeAnomalies: false });
    assert.equal(dash1.totalRequests, 40);

    const tel1 = telemetryDb.getConversationTelemetry(dir, "conv-scale-000");
    assert.equal(tel1.conversationId, "conv-scale-000");
    assert.equal(tel1.outputTokens, 500);
    assert.equal(tel1.rounds, 1);

    // Mutate conv-scale-000 DB and confirm cache picks up new token count
    makeMinimalConvDb(dir, "conv-scale-000", baseMs + 1000, 1234);
    const tel2 = telemetryDb.getConversationTelemetry(dir, "conv-scale-000");
    assert.equal(tel2.outputTokens, 1234);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// =========================================================================
// 4. LocalMediaServer Concurrent Range & Edge Header Resilience
// =========================================================================
test("moat: LocalMediaServer serves concurrent range slices and rejects invalid ranges with 416", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "maomao-media-moat-"));
  const mp4 = path.join(dir, "clip.mp4");
  const payload = Buffer.alloc(65536, 0x42);
  payload.write("HEADER", 0);
  payload.write("FOOTER", 65530);
  fs.writeFileSync(mp4, payload);

  const srv = new LocalMediaServer();
  await srv.start();
  t.after(async () => {
    await srv.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const url = srv.register(mp4);
  const [r1, r2, r3, rBad] = await Promise.all([
    fetch(url, { headers: { Range: "bytes=0-5" } }),
    fetch(url, { headers: { Range: "bytes=65530-65535" } }),
    fetch(url, { headers: { Range: "bytes=100-199" } }),
    fetch(url, { headers: { Range: "bytes=999999-1000000" } }),
  ]);

  assert.equal(r1.status, 206);
  assert.equal(await r1.text(), "HEADER");
  assert.equal(r2.status, 206);
  assert.equal(await r2.text(), "FOOTER");
  assert.equal(r3.status, 206);
  assert.equal((await r3.arrayBuffer()).byteLength, 100);
  assert.equal(rBad.status, 416);
});

// =========================================================================
// 5. i18n Red-Line Case-Insensitive Invariant Moat
// =========================================================================
test("moat: i18n red-line guard blocks mixed-case model names and effort labels unconditionally", () => {
  const mustProtect = [
    "extra high",
    "EXTRA HIGH",
    "xhigh",
    "GEMINI 4 NEON (XHIGH)",
    "claude sonnet 4.6 (thinking)",
    "gpt-5.2",
    "orchestrator",
    "Orchestrator (Hydrogen)",
    "minimal",
    "off",
    "low",
    "medium",
    "high",
    "max",
    "auto",
  ];
  for (const sample of mustProtect) {
    assert.equal(isProtectedModelOrEffortText(sample), true, `Red-line MUST protect: ${sample}`);
  }
});

// =========================================================================
// 6. Unified Storage Path Resolution, Atomic Migration & Clean Legacy Deletion
// =========================================================================
test("moat: shared/paths unifies storage under plugin_data/maomao-wallpaper, migrates all legacy configs atomically, and deletes legacy dirs cleanly", async () => {
  const sharedPaths = require("../../shared/paths.cjs");
  const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), "maomao-paths-home-"));
  try {
    const fakeAgyDir = path.join(fakeHome, ".gemini", "antigravity");
    const unifiedDir = sharedPaths.resolveUnifiedDataDir({ homeDir: fakeHome });
    assert.equal(unifiedDir, path.join(fakeAgyDir, "plugin_data", "maomao-wallpaper"));
    assert.equal(
      sharedPaths.getSettingsFilePath({ homeDir: fakeHome, ignoreEnv: true }),
      path.join(unifiedDir, "settings.json")
    );
    assert.equal(
      sharedPaths.getQuotaCacheFilePath({ homeDir: fakeHome }),
      path.join(unifiedDir, "quota-cache.json")
    );

    // Seed all 3 scattered legacy directories
    const legacyDream = path.join(fakeHome, ".antigravity-dream-skin");
    const legacyWidget = path.join(fakeHome, ".antigravity-cat-widget");
    const legacyOldPlugin = path.join(fakeAgyDir, "plugin_data", "antigravity-star-suite");

    fs.mkdirSync(path.join(legacyDream, "runtime", "Cache"), { recursive: true });
    fs.writeFileSync(path.join(legacyDream, "settings.json"), JSON.stringify({ enabled: true, mediaType: "video", customMediaPath: "D:\\clip.mp4" }), "utf8");
    fs.writeFileSync(path.join(legacyDream, "host-state.json"), JSON.stringify({ agyVersion: "2.38.0" }), "utf8");
    fs.writeFileSync(path.join(legacyDream, "i18n-override.json"), JSON.stringify({ "Custom Btn": "自定义按钮" }), "utf8");
    fs.writeFileSync(path.join(legacyDream, "star-suite-sidecar.pid.json"), JSON.stringify({ pid: 99999 }), "utf8");
    fs.writeFileSync(path.join(legacyDream, "runtime", "Cache", "junk.bin"), Buffer.alloc(1024, 0x7f));

    fs.mkdirSync(path.join(legacyOldPlugin, "subagent-archives", "batch-001"), { recursive: true });
    fs.writeFileSync(path.join(legacyOldPlugin, "quota-cache.json"), JSON.stringify({ groups: [{ id: "gemini-pro" }] }), "utf8");
    fs.writeFileSync(path.join(legacyOldPlugin, "subagent-archives", "batch-001", "manifest.json"), JSON.stringify({ batchId: "batch-001" }), "utf8");

    fs.mkdirSync(legacyWidget, { recursive: true });
    fs.writeFileSync(path.join(legacyWidget, "settings.json"), JSON.stringify({ scale: 180 }), "utf8");
    fs.writeFileSync(path.join(legacyWidget, "usage-v2.json"), JSON.stringify({ days: [] }), "utf8");

    // Run atomic migration + legacy deletion
    const res1 = sharedPaths.migrateLegacyStorage({ homeDir: fakeHome, deleteLegacy: true });
    assert.equal(res1.ok, true);
    assert.equal(res1.alreadyClean, false);
    assert.equal(res1.errors.length, 0);
    assert.equal(res1.deletedDirs.length, 3);

    // Verify all user files migrated intact
    assert.equal(JSON.parse(fs.readFileSync(path.join(unifiedDir, "settings.json"), "utf8")).customMediaPath, "D:\\clip.mp4");
    assert.equal(JSON.parse(fs.readFileSync(path.join(unifiedDir, "host-state.json"), "utf8")).agyVersion, "2.38.0");
    assert.equal(JSON.parse(fs.readFileSync(path.join(unifiedDir, "i18n-override.json"), "utf8"))["Custom Btn"], "自定义按钮");
    assert.equal(JSON.parse(fs.readFileSync(path.join(unifiedDir, "quota-cache.json"), "utf8")).groups[0].id, "gemini-pro");
    assert.equal(JSON.parse(fs.readFileSync(path.join(unifiedDir, "subagent-archives", "batch-001", "manifest.json"), "utf8")).batchId, "batch-001");
    assert.equal(JSON.parse(fs.readFileSync(path.join(unifiedDir, "widget-settings.json"), "utf8")).scale, 180);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(unifiedDir, "widget-usage-v2.json"), "utf8")), { days: [] });

    // Ephemeral PID lock and abandoned Electron runtime/ cache must NOT pollute unified dir
    assert.equal(fs.existsSync(path.join(unifiedDir, "runtime")), false);
    assert.equal(fs.existsSync(path.join(unifiedDir, "star-suite-sidecar.pid.json")), false);

    // All 3 legacy directories must be completely removed
    assert.equal(fs.existsSync(legacyDream), false);
    assert.equal(fs.existsSync(legacyWidget), false);
    assert.equal(fs.existsSync(legacyOldPlugin), false);

    // Idempotent second run
    const res2 = sharedPaths.migrateLegacyStorage({ homeDir: fakeHome, deleteLegacy: true });
    assert.equal(res2.ok, true);
    assert.equal(res2.alreadyClean, true);

    // Never clobber existing newer unified settings.json if a stale legacy dir reappears
    fs.mkdirSync(legacyDream, { recursive: true });
    fs.writeFileSync(path.join(legacyDream, "settings.json"), JSON.stringify({ enabled: false, customMediaPath: "STALE" }), "utf8");
    const res3 = sharedPaths.migrateLegacyStorage({ homeDir: fakeHome, deleteLegacy: true });
    assert.equal(res3.ok, true);
    assert.equal(JSON.parse(fs.readFileSync(path.join(unifiedDir, "settings.json"), "utf8")).customMediaPath, "D:\\clip.mp4");
    assert.equal(fs.existsSync(legacyDream), false);

    // Plugin updater refuses to overwrite unified user config dir
    await assert.rejects(
      updater.downloadAndInstallUpdate({
        downloadUrl: "https://github.com/Fish-under-sea/Antigravity-maomao/releases/download/v0.4.5/pkg.zip",
        targetDir: sharedPaths.resolveUnifiedDataDir(),
        fetchImpl: async () => { throw new Error("should not fetch"); },
      }),
      /禁止覆盖用户配置目录/
    );
  } finally {
    fs.rmSync(fakeHome, { recursive: true, force: true });
  }
});
