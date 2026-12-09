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
const { installComposerBeam } = require("../src/host/modules/composer-beam.cjs");
const { installWorkbenchEnhancer } = require("../src/host/modules/workbench-enhancer.cjs");
const { installTheme, THEME_REV } = require("../src/host/theme.cjs");
const vm = require("node:vm");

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
        state = { ready: "complete", themed: true, owner: payload.owner, rev: 29, stale: false, mediaHealthy: true };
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
test("moat: shared/paths unifies storage under plugin_data/antigravity-star-suite (matching plugin.json name), migrates legacy configs atomically, and deletes legacy dirs cleanly", async () => {
  const sharedPaths = require("../../shared/paths.cjs");
  const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), "maomao-paths-home-"));
  try {
    const fakeAgyDir = path.join(fakeHome, ".gemini", "antigravity");
    const unifiedDir = sharedPaths.resolveUnifiedDataDir({ homeDir: fakeHome });
    assert.equal(unifiedDir, path.join(fakeAgyDir, "plugin_data", "antigravity-star-suite"));
    assert.equal(
      sharedPaths.getSettingsFilePath({ homeDir: fakeHome, ignoreEnv: true }),
      path.join(unifiedDir, "settings.json")
    );
    assert.equal(
      sharedPaths.getQuotaCacheFilePath({ homeDir: fakeHome }),
      path.join(unifiedDir, "quota-cache.json")
    );

    // Seed all 3 scattered/old-named legacy directories
    const legacyDream = path.join(fakeHome, ".antigravity-dream-skin");
    const legacyWidget = path.join(fakeHome, ".antigravity-cat-widget");
    const legacyMaomao = path.join(fakeAgyDir, "plugin_data", "maomao-wallpaper");

    fs.mkdirSync(path.join(legacyDream, "runtime", "Cache"), { recursive: true });
    fs.writeFileSync(path.join(legacyDream, "settings.json"), JSON.stringify({ enabled: false, mediaType: "preset" }), "utf8");
    fs.writeFileSync(path.join(legacyDream, "host-state.json"), JSON.stringify({ agyVersion: "2.38.0" }), "utf8");
    fs.writeFileSync(path.join(legacyDream, "i18n-override.json"), JSON.stringify({ "Custom Btn": "自定义按钮" }), "utf8");
    fs.writeFileSync(path.join(legacyDream, "star-suite-sidecar.pid.json"), JSON.stringify({ pid: 99999 }), "utf8");
    fs.writeFileSync(path.join(legacyDream, "runtime", "Cache", "junk.bin"), Buffer.alloc(1024, 0x7f));

    fs.mkdirSync(path.join(legacyMaomao, "subagent-archives", "batch-001"), { recursive: true });
    fs.writeFileSync(path.join(legacyMaomao, "settings.json"), JSON.stringify({ enabled: true, mediaType: "video", customMediaPath: "D:\\clip.mp4" }), "utf8");
    fs.writeFileSync(path.join(legacyMaomao, "quota-cache.json"), JSON.stringify({ groups: [{ id: "gemini-pro" }] }), "utf8");
    fs.writeFileSync(path.join(legacyMaomao, "subagent-archives", "batch-001", "manifest.json"), JSON.stringify({ batchId: "batch-001" }), "utf8");

    fs.mkdirSync(legacyWidget, { recursive: true });
    fs.writeFileSync(path.join(legacyWidget, "settings.json"), JSON.stringify({ scale: 180 }), "utf8");
    fs.writeFileSync(path.join(legacyWidget, "usage-v2.json"), JSON.stringify({ days: [] }), "utf8");

    // Run atomic migration + legacy deletion
    const res1 = sharedPaths.migrateLegacyStorage({ homeDir: fakeHome, deleteLegacy: true });
    assert.equal(res1.ok, true);
    assert.equal(res1.alreadyClean, false);
    assert.equal(res1.errors.length, 0);
    assert.equal(res1.deletedDirs.length, 3);

    // Verify newer maomao-wallpaper settings & archives win over older legacy fallback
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
    assert.equal(fs.existsSync(legacyMaomao), false);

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

// =========================================================================
// 7. Renderer Perf & Memory Leak Moats (Stylesheet Thrash, Detached Fiber Leak, Port Churn)
// =========================================================================
test("moat: composer-beam writes stylesheet exactly once across repeated rescan/update calls (0 style thrash)", () => {
  let styleWrites = 0;
  function makeEl(tag) {
    let _text = "";
    const attrs = new Map();
    const el = {
      tagName: String(tag).toUpperCase(),
      id: "",
      className: "",
      isConnected: true,
      parentElement: null,
      children: [],
      style: { setProperty() {}, removeProperty() {} },
      classList: { contains: () => false, add() {}, remove() {} },
      get textContent() { return _text; },
      set textContent(v) {
        if (el.tagName === "STYLE") styleWrites += 1;
        _text = String(v ?? "");
      },
      setAttribute(k, v) { attrs.set(k, String(v)); if (k === "id") el.id = String(v); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      appendChild(c) { c.parentElement = el; el.children.push(c); return c; },
      remove() {
        el.isConnected = false;
        if (el.parentElement) {
          const i = el.parentElement.children.indexOf(el);
          if (i >= 0) el.parentElement.children.splice(i, 1);
          el.parentElement = null;
        }
      },
      querySelector: () => null,
      querySelectorAll: () => [],
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 320, height: 80 }),
    };
    return el;
  }
  const head = makeEl("head");
  const body = makeEl("body");
  const html = makeEl("html");
  const doc = {
    documentElement: html,
    head,
    body,
    hidden: false,
    createElement: makeEl,
    getElementById: (id) => head.children.find((c) => c.id === id) || body.children.find((c) => c.id === id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {},
  };
  const win = {
    document: doc,
    devicePixelRatio: 1,
    addEventListener() {},
    removeEventListener() {},
    getComputedStyle: () => ({ position: "relative", borderTopLeftRadius: "12px" }),
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    setTimeout: () => 1,
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {},
  };
  const sandbox = { window: win, document: doc, performance, setTimeout: win.setTimeout, clearTimeout: win.clearTimeout, setInterval: win.setInterval, clearInterval: win.clearInterval, requestAnimationFrame: win.requestAnimationFrame, cancelAnimationFrame: win.cancelAnimationFrame };
  vm.runInNewContext(`(${installComposerBeam.toString()})({ owner: "moat-beam", enabled: true, palette: "star-neko" })`, sandbox);
  assert.equal(styleWrites, 1, "initial mount must write style textContent once");

  const handle = sandbox.window.__agyMaomaoComposerBeam;
  assert.ok(handle);
  for (let i = 0; i < 10; i++) {
    handle.update({ owner: "moat-beam", enabled: true, palette: i % 2 ? "aurora" : "star-neko" });
  }
  assert.equal(styleWrites, 1, "repeated updates/rescans must NOT rewrite identical BEAM_CSS stylesheet");
  handle.destroy();
});

test("moat: workbench-enhancer prunes detached code blocks on subsequent scan (prevents React Fiber memory leak)", () => {
  function makeEl(tag, text = "") {
    const attrs = new Map();
    const el = {
      nodeType: 1,
      tagName: String(tag).toUpperCase(),
      id: "",
      className: "",
      isConnected: true,
      parentElement: null,
      parentNode: null,
      children: [],
      childNodes: [],
      _text: text,
      style: { setProperty() {}, removeProperty() {} },
      classList: { contains: () => false, add() {}, remove() {} },
      get textContent() { return el.children.length ? el.children.map((c) => c.textContent).join("") + el._text : el._text; },
      set textContent(v) { el._text = String(v ?? ""); },
      get firstChild() { return el.children[0] || null; },
      setAttribute(k, v) { attrs.set(k, String(v)); if (k === "id") el.id = String(v); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      hasAttribute(k) { return attrs.has(k); },
      removeAttribute(k) { attrs.delete(k); },
      appendChild(c) { c.parentElement = el; c.parentNode = el; el.children.push(c); el.childNodes.push(c); return c; },
      append(...cs) { cs.forEach((c) => el.appendChild(c)); },
      insertBefore(c, ref) {
        c.parentElement = el; c.parentNode = el;
        const idx = ref ? el.children.indexOf(ref) : -1;
        if (idx >= 0) { el.children.splice(idx, 0, c); el.childNodes.splice(idx, 0, c); }
        else { el.children.push(c); el.childNodes.push(c); }
        return c;
      },
      remove() {
        el.isConnected = false;
        if (el.parentElement) {
          const i = el.parentElement.children.indexOf(el);
          if (i >= 0) el.parentElement.children.splice(i, 1);
          const j = el.parentElement.childNodes.indexOf(el);
          if (j >= 0) el.parentElement.childNodes.splice(j, 1);
          el.parentElement = null; el.parentNode = null;
        }
      },
      matches(sel) {
        if (sel === "pre") return el.tagName === "PRE";
        if (sel.includes("agy-mm-code-fold-bar")) return el.className.includes("agy-mm-code-fold-bar");
        return false;
      },
      closest() { return null; },
      querySelector(sel) { return el.querySelectorAll(sel)[0] || null; },
      querySelectorAll(sel) {
        const out = [];
        const walk = (n) => { for (const c of n.children) { if (c.matches(sel)) out.push(c); walk(c); } };
        walk(el);
        return out;
      },
      addEventListener() {},
      removeEventListener() {},
    };
    return el;
  }
  const head = makeEl("head");
  const body = makeEl("body");
  const html = makeEl("html");
  html.appendChild(head);
  html.appendChild(body);
  const longPre = makeEl("pre", Array.from({ length: 65 }, (_, i) => `line ${i}`).join("\n"));
  body.appendChild(longPre);

  const doc = {
    documentElement: html,
    head,
    body,
    createElement: makeEl,
    createElementNS: (_ns, tag) => makeEl(tag),
    getElementById: (id) => html.querySelectorAll("*").find((c) => c.id === id) || null,
    querySelector: (sel) => html.querySelector(sel),
    querySelectorAll: (sel) => html.querySelectorAll(sel),
    addEventListener() {},
    removeEventListener() {},
  };
  const win = {
    document: doc,
    addEventListener() {},
    removeEventListener() {},
    setTimeout: () => 1,
    clearTimeout() {},
  };
  const sandbox = { window: win, document: doc, setTimeout: win.setTimeout, clearTimeout: win.clearTimeout, Date };
  const st1 = vm.runInNewContext(
    `(${installWorkbenchEnhancer.toString()})({ owner: "moat-wb", workbench: { codeFold: true, contextMenu: false, inlineDiff: false, fullTextSearch: false, thoughtTranslate: "off" } })`,
    sandbox
  );
  assert.equal(st1.counts.codeFoldBlocks, 1, "long <pre> should be tracked");

  // Detach the <pre> (simulating React unmounting an older chat turn) and rescan
  longPre.remove();
  const st2 = sandbox.window.__agyMaomaoWorkbench.scanNow();
  assert.equal(st2.counts.codeFoldBlocks, 0, "detached <pre> MUST be pruned from tracking Map to prevent Fiber leak");
  sandbox.window.__agyMaomaoWorkbench.destroy();
});

test("moat: HostController hostBuild fingerprint ignores ephemeral localhost port changes (no false i18n reload)", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "maomao-port-moat-"));
  try {
    const stateFile = path.join(tmpDir, "host-state.json");
    let capturedProbe = "";
    const captureClient = {
      closed: false,
      async evaluate(code) {
        if (code.startsWith("({ready:")) {
          capturedProbe = code;
          return { ready: "complete", themed: false, owner: "", rev: 0, stale: false, hostDark: true, hostTokens: {}, hostBuild: null };
        }
        return { applied: true };
      },
      close() { this.closed = true; },
    };
    const hc0 = new HostController(
      { payload: (c) => ({ ...c, image: "data:image/png;base64,AA==" }) },
      () => {},
      { owner: "port-cap", hostStateFile: stateFile, discover: async () => ({ port: 41234, target: { webSocketDebuggerUrl: "ws://127.0.0.1:41234/p" } }), createClient: () => captureClient }
    );
    await hc0.update({ enabled: false });
    await hc0.stop();
    assert.ok(capturedProbe.includes("hostBuild:"), "heartbeat must include hostBuild probe on initial connect");

    const runProbeForPort = (port) => vm.runInNewContext(capturedProbe, {
      window: {},
      navigator: { userAgent: "Antigravity/2.40.0 Electron/45.1.0 Chrome/136.0.0.0" },
      getComputedStyle: () => ({ getPropertyValue: () => "" }),
      document: {
        readyState: "complete",
        body: { classList: { contains: () => false }, getAttribute: () => null },
        documentElement: { classList: { contains: () => false }, getAttribute: () => null },
        querySelector: () => ({ getAttribute: () => `http://127.0.0.1:${port}/assets/workbench-abc123.js` }),
      },
    }).hostBuild;

    const b1 = runProbeForPort(41234);
    const b2 = runProbeForPort(58901);
    assert.equal(b1.fingerprint, b2.fingerprint, "ephemeral localhost port rotation must produce identical hostBuild fingerprint");

    fs.writeFileSync(stateFile, JSON.stringify({ lastHostBuild: b1.fingerprint, agyVersion: b1.agyVersion }), "utf8");
    const client = {
      closed: false,
      async evaluate(code) {
        if (code.startsWith("({ready:")) {
          return { ready: "complete", themed: false, owner: "", rev: 0, stale: false, hostDark: true, hostTokens: {}, hostBuild: b2 };
        }
        return { applied: true };
      },
      close() { this.closed = true; },
    };
    const hc = new HostController(
      { payload: (c) => ({ ...c, image: "data:image/png;base64,AA==" }) },
      () => {},
      {
        owner: "port-moat",
        hostStateFile: stateFile,
        discover: async () => ({ port: 58901, target: { webSocketDebuggerUrl: "ws://127.0.0.1:58901/p" } }),
        createClient: () => client,
      }
    );
    await hc.update({ enabled: false, features: { i18n: { mode: "auto" } } });
    assert.equal(hc.lastAgyUpgradeReloadAt, null, "port-only change must NOT trigger AGY upgrade i18n reload");
    await hc.stop();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("moat: installTheme keeps video opacity < 1 (max 0.999) and raw scrim alpha to prevent Windows DirectComposition MPO flicker", async () => {
  assert.equal(THEME_REV, 29);
  function makeEl(tag) {
    const attrs = new Map();
    const styleProps = new Map();
    const el = {
      tagName: String(tag).toUpperCase(),
      id: "",
      className: "",
      textContent: "",
      isConnected: true,
      parentElement: null,
      children: [],
      style: {
        opacity: "",
        backgroundColor: "",
        setProperty(k, v) { styleProps.set(k, String(v)); },
        getPropertyValue(k) { return styleProps.get(k) || ""; },
        getPropertyPriority() { return ""; },
        removeProperty(k) { styleProps.delete(k); },
      },
      classList: {
        _set: new Set(),
        add(...xs) { xs.forEach((x) => this._set.add(x)); },
        remove(...xs) { xs.forEach((x) => this._set.delete(x)); },
        contains(x) { return this._set.has(x); },
      },
      setAttribute(k, v) { attrs.set(k, String(v)); if (k === "id") el.id = String(v); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      hasAttribute(k) { return attrs.has(k); },
      removeAttribute(k) { attrs.delete(k); },
      append(...cs) { cs.forEach((c) => { c.parentElement = el; el.children.push(c); }); },
      prepend(...cs) { cs.forEach((c) => { c.parentElement = el; el.children.unshift(c); }); },
      remove() {
        el.isConnected = false;
        if (el.parentElement) {
          const i = el.parentElement.children.indexOf(el);
          if (i >= 0) el.parentElement.children.splice(i, 1);
          el.parentElement = null;
        }
      },
      addEventListener() {},
      removeEventListener() {},
      matches: () => false,
      closest: () => null,
      contains: () => false,
      querySelector: () => null,
      querySelectorAll: () => [],
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }),
      play: () => Promise.resolve(),
      pause() {},
      load() {},
    };
    return el;
  }
  const head = makeEl("head");
  const body = makeEl("body");
  body.classList.add("dark");
  const html = makeEl("html");
  const root = makeEl("div");
  root.id = "root";
  body.append(root);
  const doc = {
    documentElement: html,
    head,
    body,
    hidden: false,
    createElement: makeEl,
    querySelector: (sel) => (sel === "#root" ? root : null),
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {},
  };
  const win = {
    innerWidth: 1280,
    innerHeight: 720,
    addEventListener() {},
    removeEventListener() {},
  };
  const sandbox = {
    window: win,
    document: doc,
    innerWidth: 1280,
    innerHeight: 720,
    getComputedStyle: () => ({ backgroundColor: "rgb(14, 15, 22)", backgroundImage: "none" }),
    MutationObserver: class { observe() {} disconnect() {} },
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
    setTimeout: () => 1,
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {},
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    Date,
  };
  const run = (cfg) => vm.runInNewContext(`(${installTheme.toString()})(${JSON.stringify(cfg)})`, sandbox);

  // 1. Video with opacity=0.55, scrim=0.60 must apply exact opacity=0.55 and raw scrim=0.6 (never opacity=1 + 0.78 folded scrim)
  await run({ owner: "mpo-moat", mediaKind: "video", mediaUrl: "http://127.0.0.1:1/a.mp4", opacity: 0.55, scrim: 0.6, fit: "adaptive" });
  const layer = body.children.find((c) => c.id === "agy-dream-wallpaper-v2");
  const vid = layer.children.find((c) => c.id === "agy-dream-media-v2");
  const scrim = layer.children.find((c) => c.id === "agy-dream-scrim-v2");
  assert.equal(vid.style.opacity, "0.55", "video must use configured opacity directly");
  assert.equal(scrim.style.backgroundColor, "rgba(10,11,16,0.6)", "scrim must use raw scrim alpha without Porter-Duff folding");

  // 2. Video even at opacity=1 (100%) must clamp to 0.999 (< 1) to stay off erratic DWM MPO YUV overlay promotion
  await run({ owner: "mpo-moat", mediaKind: "video", mediaUrl: "http://127.0.0.1:1/a.mp4", opacity: 1, scrim: 0.2, fit: "cover" });
  assert.equal(vid.style.opacity, "0.999", "video at 100% opacity must clamp to 0.999 to prevent DWM MPO promotion/demotion flicker");
  assert.equal(scrim.style.backgroundColor, "rgba(10,11,16,0.2)");

  // 3. Static image at opacity=1 retains exact opacity=1
  await run({ owner: "mpo-moat", mediaKind: "image", image: "data:image/png;base64,AA==", opacity: 1, scrim: 0.15, fit: "cover" });
  const img = layer.children.find((c) => c.id === "agy-dream-media-v2");
  assert.equal(img.style.opacity, "1");
  assert.equal(scrim.style.backgroundColor, "rgba(10,11,16,0.15)");

  sandbox.window.__agyDreamSkinV2.destroy();
});
