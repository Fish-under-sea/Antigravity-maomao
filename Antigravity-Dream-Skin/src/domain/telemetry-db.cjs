'use strict';

/**
 * 本地 Antigravity 遥测、用量看板、对话全文检索与轨迹缓存分析（纯 MIT，零外部依赖）。
 * 性能优化：增量偏移读取 transcript、范围 mtime 剪枝、轻量只读事件查询、磁盘持久化增量索引。
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const { fields, first, nested, string, milliseconds } = require('./protobuf.cjs');
const { getTelemetryIndexFilePath, getTelemetryEventsIndexFilePath, resolveAgyAppDataDir } = require('../../../shared/paths.cjs');

let DatabaseSync = null;
try {
  const sqliteMod = (typeof process.getBuiltinModule === 'function' && process.getBuiltinModule('node:sqlite'))
    || require('node:sqlite');
  if (sqliteMod && typeof sqliteMod.DatabaseSync === 'function') DatabaseSync = sqliteMod.DatabaseSync;
} catch {
  DatabaseSync = null;
}

const VALID_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/;
const FENCE_RE = /```[^\n]*\n([\s\S]*?)```/g;
const DAY_MS = 86400_000;
const MAX_PLAUSIBLE_STREAM_TPS = 1500;
const DB_CACHE_MAX = 8;
const SUBAGENT_SUMMARY_CACHE_MAX = 512;
const META_INDEX_MAX = 2048;
const TRANSCRIPT_CACHE_MAX = 256;
const DASHBOARD_RAW_TTL_MS = 60_000;
const DASHBOARD_RESULT_CACHE_MAX = 32;
const TRAJECTORY_STATS_TTL_MS = 45_000;

const DEFAULT_RATES = [
  { model: 'gemini-4-carbon', input: 2, cache: 0.1, output: 10, until: '2026-12-01', next: { input: 4, cache: 0.2, output: 20 } },
  { model: 'gemini-4-argon', input: 2, cache: 0.1, output: 10, until: '2026-12-01', next: { input: 4, cache: 0.2, output: 20 } },
  { model: 'gemini-4-neon', input: 3, cache: 0.15, output: 15 },
  { model: 'gemini-4-hydrogen', input: 1.5, cache: 0.075, output: 7.5 },
  { model: 'gemini-3-pro', input: 2, cache: 0.1, output: 12 },
  { model: 'gemini-3-flash', input: 0.5, cache: 0.05, output: 3 },
  { model: 'gemini-2.5-pro', input: 1.25, cache: 0.31, output: 10 },
  { model: 'gemini-2.5-flash', input: 0.3, cache: 0.075, output: 2.5 },
  { model: 'claude-opus-5-5', input: 4, cache: 0.2, output: 20 },
  { model: 'claude-sonnet-5-5', input: 2, cache: 0.1, output: 10 },
  { model: 'claude-opus-4-6', input: 5, cache: 0.5, output: 25 },
  { model: 'claude-sonnet-4-6', input: 3, cache: 0.3, output: 15 },
  { model: 'claude-sonnet-4-5', input: 3, cache: 0.3, output: 15 },
  { model: 'claude-opus-4-5', input: 5, cache: 0.5, output: 25 },
  { model: 'claude-haiku-4-5', input: 1, cache: 0.1, output: 5 },
];

const dbCache = new Map();
const subagentSummaryCache = new Map();
const sessionSummaryCache = new Map();
const fileEventsCache = new Map();
const dashboardResultCache = new Map();
const trajectoryStatsCache = new Map();
const metaIndexCache = new Map();
const transcriptSummaryCache = new Map();
let fileEventsCacheDir = '';
let dashboardCache = null;
let persistedMetaLoadedDir = '';
let persistedEventsLoadedDir = '';
let persistMetaTimer = null;
let persistEventsTimer = null;

function resolveAppDataDir(appDataDir) {
  return resolveAgyAppDataDir(appDataDir);
}

function isValidConversationId(id) {
  return typeof id === 'string' && VALID_ID_RE.test(id);
}

function isTempDir(dir) {
  const norm = path.resolve(dir).toLowerCase();
  const tmp = path.resolve(os.tmpdir()).toLowerCase();
  return norm.startsWith(tmp);
}

function lruSet(map, key, value, max) {
  if (map.has(key)) map.delete(key);
  map.set(key, value);
  if (map.size > max) map.delete(map.keys().next().value);
}

function statSafe(p) {
  try {
    const s = fs.statSync(p);
    return s.isFile() ? s : null;
  } catch {
    return null;
  }
}

function dbStamp(dbPath) {
  const s1 = statSafe(dbPath);
  const s2 = statSafe(`${dbPath}-wal`);
  return `${s1 ? `${s1.mtimeMs}:${s1.size}` : ''}|${s2 ? `${s2.mtimeMs}:${s2.size}` : ''}`;
}

function dbTrioInfo(conversationsDir, id) {
  const dbPath = path.join(conversationsDir, `${id}.db`);
  const sDb = statSafe(dbPath);
  const sWal = statSafe(`${dbPath}-wal`);
  const sShm = statSafe(`${dbPath}-shm`);
  return {
    dbPath,
    exists: Boolean(sDb),
    stamp: `${sDb ? `${sDb.mtimeMs}:${sDb.size}` : ''}|${sWal ? `${sWal.mtimeMs}:${sWal.size}` : ''}`,
    mtimeMs: Math.max(sDb ? sDb.mtimeMs : 0, sWal ? sWal.mtimeMs : 0),
    sizeBytes: (sDb ? sDb.size : 0) + (sWal ? sWal.size : 0) + (sShm ? sShm.size : 0),
  };
}

// ---------------- 分层持久化增量索引（轻量 meta+subSummary 秒开 + 看板懒加载压缩元组） ----------------

function atomicWriteFile(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, filePath);
}

function loadPersistedMetaIndex(dir) {
  if (!dir || isTempDir(dir) || persistedMetaLoadedDir === dir) return;
  persistedMetaLoadedDir = dir;
  try {
    const indexPath = getTelemetryIndexFilePath({ appDataDir: dir });
    if (!fs.existsSync(indexPath)) return;
    const raw = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
    if (!raw || raw.version !== 2 || raw.dir !== dir) return;
    const convDir = path.join(dir, 'conversations');
    if (raw.meta && typeof raw.meta === 'object') {
      for (const [id, rec] of Object.entries(raw.meta)) {
        if (rec && rec.stamp && rec.value) lruSet(metaIndexCache, path.join(convDir, `${id}.db`), rec, META_INDEX_MAX);
      }
    }
    if (raw.subs && typeof raw.subs === 'object') {
      for (const [key, rec] of Object.entries(raw.subs)) {
        if (rec && rec.stamp && rec.value) lruSet(subagentSummaryCache, key, rec, SUBAGENT_SUMMARY_CACHE_MAX);
      }
    }
  } catch {}
}

function persistMetaIndexNow(dir) {
  if (!dir || isTempDir(dir)) return;
  try {
    const indexPath = getTelemetryIndexFilePath({ appDataDir: dir });
    const convPrefix = path.join(dir, 'conversations') + path.sep;
    const meta = {};
    for (const [dbPath, rec] of metaIndexCache.entries()) {
      if (dbPath.startsWith(convPrefix) && dbPath.endsWith('.db')) meta[path.basename(dbPath, '.db')] = rec;
    }
    const subs = {};
    for (const [key, rec] of subagentSummaryCache.entries()) {
      if (key.startsWith(convPrefix)) subs[key] = rec;
    }
    atomicWriteFile(indexPath, JSON.stringify({ version: 2, dir, savedAt: Date.now(), meta, subs }));
  } catch {}
}

function schedulePersistMeta(dir, immediate = false) {
  if (!dir || isTempDir(dir)) return;
  if (immediate) {
    if (persistMetaTimer) { clearTimeout(persistMetaTimer); persistMetaTimer = null; }
    persistMetaIndexNow(dir);
    return;
  }
  if (persistMetaTimer) return;
  persistMetaTimer = setTimeout(() => { persistMetaTimer = null; persistMetaIndexNow(dir); }, 1200);
  persistMetaTimer.unref?.();
}

function packEventTuple(e, modelTable, modelIdxMap) {
  const m = e.model || '';
  let mi = modelIdxMap.get(m);
  if (mi === undefined) { mi = modelTable.length; modelTable.push(m); modelIdxMap.set(m, mi); }
  const roleCode = e.role === 'execution' ? 2 : e.role === 'planner' ? 1 : 0;
  return [
    e.id, e.requestId || '', e.timestampMs != null ? Math.round(e.timestampMs) : null, mi, roleCode,
    e.inputTokens || 0, e.cacheReadTokens || 0, e.outputTokens || 0, e.thinkingTokens || 0, e.responseTokens || 0,
    e.ttftMs != null ? Math.round(e.ttftMs) : null, e.streamingMs != null ? Math.round(e.streamingMs) : null,
    e.stepDurationMs != null ? Math.round(e.stepDurationMs) : null, e.retries || 0,
    e.error ? String(e.error).slice(0, 240) : '',
    e.retryErrors && e.retryErrors.length ? e.retryErrors.slice(0, 4).map((x) => String(x).slice(0, 160)) : 0,
  ];
}

function unpackEventTuple(t, conversationId, modelTable) {
  const inputTokens = t[5] || 0, cacheReadTokens = t[6] || 0, outputTokens = t[7] || 0;
  const ttftMs = t[10], streamingMs = t[11], stepDurationMs = t[12];
  const durationMs = ttftMs != null && streamingMs != null ? ttftMs + streamingMs : null;
  const isStreamed = Boolean(streamingMs != null && streamingMs >= 500 && outputTokens >= 20);
  const tpsDurationMs = isStreamed ? streamingMs : durationMs;
  const tps = tpsDurationMs != null && tpsDurationMs > 0 ? Number(((outputTokens * 1000) / tpsDurationMs).toFixed(1)) : null;
  const wholeTps = durationMs != null && durationMs > 0 ? Number(((outputTokens * 1000) / durationMs).toFixed(1)) : null;
  const totalIn = inputTokens + cacheReadTokens;
  const event = {
    id: t[0], requestId: t[1] || '', conversationId, timestampMs: t[2], model: modelTable[t[3]] || '',
    role: t[4] === 2 ? 'execution' : t[4] === 1 ? 'planner' : '',
    inputTokens, cacheReadTokens, outputTokens,
    cacheHitPercent: totalIn > 0 ? Number(((cacheReadTokens / totalIn) * 100).toFixed(1)) : null,
    thinkingTokens: t[8] || 0, responseTokens: t[9] || 0, ttftMs, streamingMs, durationMs, stepDurationMs, tpsDurationMs,
    tps, wholeTps, tpsMode: tps == null ? null : (isStreamed ? 'stream' : 'whole'),
    error: t[14] || '', status: t[14] ? 'error' : outputTokens > 0 ? 'success' : 'recorded',
    retries: t[13] || 0, retryErrors: Array.isArray(t[15]) ? t[15] : [],
  };
  event.costUsd = estimateCost(event);
  return event;
}

function loadPersistedEventsIndex(dir) {
  if (!dir || isTempDir(dir) || persistedEventsLoadedDir === dir) return;
  persistedEventsLoadedDir = dir;
  try {
    const filePath = `${getTelemetryEventsIndexFilePath({ appDataDir: dir })}.gz`;
    if (!fs.existsSync(filePath)) return;
    const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(filePath)).toString('utf8'));
    if (!raw || raw.version !== 2 || raw.dir !== dir || !Array.isArray(raw.models) || !raw.files) return;
    fileEventsCacheDir = dir;
    for (const [file, rec] of Object.entries(raw.files)) {
      if (!rec || !rec.stamp || !Array.isArray(rec.rows)) continue;
      const convId = file.slice(0, -3);
      fileEventsCache.set(file, { stamp: rec.stamp, events: rec.rows.map((t) => unpackEventTuple(t, convId, raw.models)) });
    }
  } catch {}
}

function persistEventsIndexNow(dir) {
  if (!dir || isTempDir(dir) || fileEventsCacheDir !== dir) return;
  try {
    const filePath = `${getTelemetryEventsIndexFilePath({ appDataDir: dir })}.gz`;
    const models = [];
    const modelIdxMap = new Map();
    const files = {};
    for (const [file, rec] of fileEventsCache.entries()) {
      files[file] = { stamp: rec.stamp, rows: rec.events.map((e) => packEventTuple(e, models, modelIdxMap)) };
    }
    const gz = zlib.gzipSync(Buffer.from(JSON.stringify({ version: 2, dir, savedAt: Date.now(), models, files }), 'utf8'), { level: 3 });
    atomicWriteFile(filePath, gz);
  } catch {}
}

function schedulePersistEvents(dir, immediate = false) {
  if (!dir || isTempDir(dir)) return;
  if (immediate) {
    if (persistEventsTimer) { clearTimeout(persistEventsTimer); persistEventsTimer = null; }
    persistEventsIndexNow(dir);
    return;
  }
  if (persistEventsTimer) return;
  persistEventsTimer = setTimeout(() => { persistEventsTimer = null; persistEventsIndexNow(dir); }, 1500);
  persistEventsTimer.unref?.();
}

function normalizeCategoryKey(label, index) {
  const low = String(label || '').trim().toLowerCase();
  if (!low) return `group-${index}`;
  if (low.includes('system')) return 'system';
  if (low.includes('mcp')) return 'mcp';
  if (low.includes('subagent')) return 'subagents';
  if (low === 'skills' || low.includes('skill')) return 'skills';
  if (low.includes('plugin')) return 'plugins';
  if (low.includes('rule')) return 'rules';
  if (low === 'tools' || low.includes('tool')) return 'tools';
  if (low.includes('message') || low.includes('chat')) return 'messages';
  if (low.includes('memory') || low.includes('artifact')) return 'memory';
  return low.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `group-${index}`;
}

function decodePackedVarints(buf) {
  const out = [];
  let val = 0;
  let shift = 0;
  for (const byte of buf) {
    val |= (byte & 0x7f) << shift;
    if (byte & 0x80) {
      shift += 7;
      if (shift > 35) break;
    } else {
      out.push(val);
      val = 0;
      shift = 0;
    }
  }
  return out;
}

function decodeGeneration(bytes, { includeContext = true } = {}) {
  const generation = fields(bytes);
  const chat = nested(generation, 1);
  const planExecute = nested(nested(generation, 3), 60);
  const usage = nested(chat, 4);
  const modelEnum = first(chat, 3, 0) || null;
  const executionModelEnum = first(planExecute, 1, 0) || null;

  let requestId = '';
  for (const entryBytes of chat.get(20) || []) {
    if (typeof entryBytes === 'number') continue;
    try {
      const entry = fields(entryBytes);
      if (string(entry, 1) === 'request_id') { requestId = string(entry, 2); break; }
    } catch {}
  }

  const retryErrors = [];
  for (const errBytes of chat.get(17) || []) {
    if (typeof errBytes === 'number') continue;
    try {
      const msg = string(fields(errBytes), 3);
      if (msg) retryErrors.push(msg);
    } catch {}
  }

  const stepIndices = (generation.get(2) || []).flatMap((v) =>
    typeof v === 'number' ? [v] : (Buffer.isBuffer(v) || v instanceof Uint8Array ? decodePackedVarints(v) : [])
  );

  let parsedContext = null;
  if (includeContext) {
    const context = nested(nested(chat, 9), 10);
    const maxTokens = first(context, 4, 0);
    if (maxTokens > 0) {
      const breakdown = nested(context, 3);
      parsedContext = {
        usedTokens: first(context, 1, 0),
        maxTokens,
        categories: (breakdown.get(1) || []).map((groupBytes, index) => {
          const group = fields(groupBytes);
          const label = string(group, 1);
          const children = (group.get(5) || []).map((cb) => {
            const child = fields(cb);
            return { label: string(child, 1), tokens: first(child, 3, 0) };
          });
          return { key: normalizeCategoryKey(label, index), label, tokens: first(group, 4, 0), children, tone: 'active' };
        }),
      };
    }
  }

  return {
    executionId: string(generation, 4),
    error: string(generation, 5),
    stepIndices,
    modelName: string(chat, 21) || string(chat, 19),
    modelEnum,
    executionModelEnum,
    role: executionModelEnum ? (modelEnum === executionModelEnum ? 'execution' : 'planner') : '',
    providerInputTokens: usage.has(2) || usage.has(5) ? first(usage, 2, 0) + first(usage, 5, 0) : null,
    inputTokens: first(usage, 2, 0),
    cacheReadTokens: first(usage, 5, 0),
    outputTokens: first(usage, 3, 0),
    thinkingTokens: first(usage, 9, 0),
    responseTokens: first(usage, 10, 0),
    requestId,
    retries: first(chat, 14, 0),
    retryErrors,
    ttftMs: milliseconds(first(chat, 11)),
    streamingMs: milliseconds(first(chat, 12)),
    context: parsedContext,
  };
}

function estimateTextTokens(text = '') {
  if (!text) return 0;
  let cjk = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if ((c >= 0x4e00 && c <= 0x9fff) || (c >= 0x3400 && c <= 0x4dbf) || (c >= 0x3000 && c <= 0x303f) || (c >= 0xff00 && c <= 0xffef)) cjk++;
  }
  return Math.ceil(cjk * 1.15 + (text.length - cjk) / 3.8);
}

function decodeCheckpointTokens(stepPayload) {
  if (!stepPayload || !stepPayload.length) return 0;
  try {
    const cp = nested(fields(stepPayload), 30);
    if (!cp || !cp.size) return 0;
    let tokens = estimateTextTokens(string(cp, 5));
    for (const reqBuf of cp.get(30) || []) {
      if (typeof reqBuf !== 'number') tokens += estimateTextTokens(string(fields(reqBuf), 1));
    }
    tokens += Math.min((cp.get(14) || []).length, 200) * 35;
    return tokens > 0 ? Math.max(500, tokens) : 0;
  } catch {
    return 0;
  }
}

function decodeTrajectoryMetaBlob(bytes) {
  const empty = { parentConversationId: '', rootConversationId: '', nestingDepth: 0, createdAtMs: null, workspaceUri: '' };
  if (!bytes || !bytes.length) return empty;
  try {
    const map = fields(bytes);
    const parentId = string(map, 5);
    const rootId = string(map, 6);
    const createdAtMs = milliseconds(first(map, 2));
    return {
      parentConversationId: isValidConversationId(parentId) ? parentId : '',
      rootConversationId: isValidConversationId(rootId) ? rootId : '',
      nestingDepth: Number(first(map, 17, 0)) || 0,
      createdAtMs: Number.isFinite(createdAtMs) ? createdAtMs : null,
      workspaceUri: string(map, 7),
    };
  } catch {
    return empty;
  }
}

function queryAllRows(db, sql, ...params) {
  const stmt = db.prepare(sql);
  // Node 24 node:sqlite 批量返回对象行时存在 v8::Object::New 原生崩溃风险，强制数组模式规避并降低 GC 压力
  if (typeof stmt.setReturnArrays === 'function') {
    stmt.setReturnArrays(true);
    return stmt.all(...params);
  }
  return stmt.all(...params).map((r) => (Array.isArray(r) ? r : Object.values(r)));
}

function queryOneRow(db, sql, ...params) {
  const stmt = db.prepare(sql);
  if (typeof stmt.setReturnArrays === 'function') {
    stmt.setReturnArrays(true);
    return stmt.get(...params) || null;
  }
  const row = stmt.get(...params);
  return row ? (Array.isArray(row) ? row : Object.values(row)) : null;
}

function openReadOnlyDb(dbPath, busyMs = 1000) {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  db.exec(`PRAGMA query_only=ON; PRAGMA busy_timeout=${busyMs};`);
  const tables = new Set(queryAllRows(db, "SELECT name FROM sqlite_master WHERE type='table'").map((r) => r[0]));
  return { db, tables };
}

function readDatabase(appDataDir, conversationId, { cache = true } = {}) {
  if (!isValidConversationId(conversationId)) return null;
  const dir = resolveAppDataDir(appDataDir);
  const dbPath = path.join(dir, 'conversations', `${conversationId}.db`);
  if (!DatabaseSync || !fs.existsSync(dbPath)) return null;

  const stamp = dbStamp(dbPath);
  const cached = dbCache.get(dbPath);
  if (cached && cached.stamp === stamp) {
    lruSet(dbCache, dbPath, cached, DB_CACHE_MAX);
    return cached.value;
  }

  let db;
  try {
    const opened = openReadOnlyDb(dbPath, 1000);
    db = opened.db;
    const { tables } = opened;

    const generations = [];
    if (tables.has('gen_metadata')) {
      for (const row of queryAllRows(db, 'SELECT idx, data FROM gen_metadata ORDER BY idx')) {
        try { generations.push({ index: row[0], ...decodeGeneration(row[1]) }); } catch {}
      }
    }

    const times = new Map();
    const checkpointSteps = [];
    let userInputCount = 0, stepCount = 0, firstStepType = null, latestCompletedCpIdx = -1, hasPayload = false;

    if (tables.has('steps')) {
      const cols = queryAllRows(db, 'PRAGMA table_info(steps)').map((c) => c[1]);
      const hasStepType = cols.includes('step_type');
      const hasStatus = cols.includes('status');
      hasPayload = cols.includes('step_payload');
      const hasMetadata = cols.includes('metadata');
      const selectCols = ['idx'];
      const iStepType = hasStepType ? selectCols.push('step_type') - 1 : -1;
      const iStatus = hasStatus ? selectCols.push('status') - 1 : -1;
      const iMeta = hasMetadata ? selectCols.push('metadata') - 1 : -1;

      for (const row of queryAllRows(db, `SELECT ${selectCols.join(', ')} FROM steps ORDER BY idx`)) {
        stepCount++;
        const rowIdx = row[0];
        const rowStepType = iStepType >= 0 ? row[iStepType] : null;
        const rowStatus = iStatus >= 0 ? row[iStatus] : null;
        const rowMeta = iMeta >= 0 ? row[iMeta] : null;
        if (firstStepType === null && hasStepType) firstStepType = rowStepType;
        if (hasStepType && rowStepType === 14) userInputCount++;
        if (hasStepType && rowStepType === 23) {
          checkpointSteps.push(rowIdx);
          if (!hasStatus || rowStatus === 3) latestCompletedCpIdx = rowIdx;
        }
        if (hasMetadata && rowMeta) {
          try {
            const f = fields(rowMeta);
            times.set(rowIdx, {
              createdMs: milliseconds(first(f, 1)),
              viewableMs: milliseconds(first(f, 6)),
              finishedMs: milliseconds(first(f, 7)),
              completedMs: milliseconds(first(f, 8)),
              startedMs: milliseconds(first(f, 32)),
            });
          } catch {}
        }
      }
    }

    let latestCheckpoint = null;
    if (latestCompletedCpIdx >= 0) {
      let summaryTokens = 0;
      if (hasPayload) {
        try {
          const cpRow = queryOneRow(db, 'SELECT step_payload FROM steps WHERE idx = ?', latestCompletedCpIdx);
          summaryTokens = decodeCheckpointTokens(cpRow && cpRow[0]);
        } catch {}
      }
      latestCheckpoint = { stepIndex: latestCompletedCpIdx, summaryTokens };
    }

    let trajectoryMeta = { parentConversationId: '', rootConversationId: '', nestingDepth: 0, createdAtMs: null, workspaceUri: '' };
    if (tables.has('trajectory_metadata_blob')) {
      try {
        const blobRow = queryOneRow(db, 'SELECT data FROM trajectory_metadata_blob LIMIT 1');
        if (blobRow && blobRow[0]) trajectoryMeta = decodeTrajectoryMetaBlob(blobRow[0]);
      } catch {}
    }

    let parentReferenceCount = 0;
    if (tables.has('parent_references')) {
      try {
        const cntRow = queryOneRow(db, 'SELECT COUNT(*) FROM parent_references');
        parentReferenceCount = Number(cntRow && cntRow[0]) || 0;
      } catch {}
    }

    const value = { generations, times, checkpointSteps, latestCheckpoint, stepCount, userInputCount, firstStepType, trajectoryMeta, parentReferenceCount };
    if (cache) lruSet(dbCache, dbPath, { stamp, value }, DB_CACHE_MAX);
    return value;
  } catch {
    return null;
  } finally {
    try { db?.close(); } catch {}
  }
}

/**
 * 轻量事件提取器（用于看板聚合）：不解析 9 分类上下文，不驱逐活跃会话 dbCache。
 */
function readDatabaseEventsLite(dir, conversationId, precomputedStamp = '') {
  const dbPath = path.join(dir, 'conversations', `${conversationId}.db`);
  if (!DatabaseSync) return [];
  const stamp = precomputedStamp || dbStamp(dbPath);
  const cachedFull = dbCache.get(dbPath);
  if (cachedFull && cachedFull.stamp === stamp) {
    return requestEvents(cachedFull.value, conversationId);
  }
  let db;
  try {
    const opened = openReadOnlyDb(dbPath, 500);
    db = opened.db;
    const { tables } = opened;
    if (!tables.has('gen_metadata')) return [];

    const generations = [];
    const neededSteps = new Set();
    for (const row of queryAllRows(db, 'SELECT idx, data FROM gen_metadata ORDER BY idx')) {
      try {
        const g = decodeGeneration(row[1], { includeContext: false });
        if (g.modelName || g.error || g.outputTokens) {
          generations.push({ index: row[0], ...g });
          for (const si of g.stepIndices) neededSteps.add(si);
        }
      } catch {}
    }
    if (!generations.length) return [];

    const times = new Map();
    if (tables.has('steps') && neededSteps.size > 0) {
      const cols = queryAllRows(db, 'PRAGMA table_info(steps)').map((c) => c[1]);
      if (cols.includes('metadata')) {
        const idxArr = [...neededSteps].filter((n) => Number.isInteger(n) && n >= 0);
        // 使用主键索引分块 IN 查询，避免全表扫描数千行无关 steps
        for (let i = 0; i < idxArr.length; i += 400) {
          const chunk = idxArr.slice(i, i + 400);
          for (const row of queryAllRows(db, `SELECT idx, metadata FROM steps WHERE idx IN (${chunk.join(',')}) AND metadata IS NOT NULL`)) {
            try {
              const f = fields(row[1]);
              times.set(row[0], {
                createdMs: milliseconds(first(f, 1)),
                finishedMs: milliseconds(first(f, 7)),
                completedMs: milliseconds(first(f, 8)),
              });
            } catch {}
          }
        }
      }
    }
    return requestEvents({ generations, times }, conversationId);
  } catch {
    return [];
  } finally {
    try { db?.close(); } catch {}
  }
}

function readTrajectoryIndexEntry(conversationsDir, id, preInfo = null) {
  const info = preInfo || dbTrioInfo(conversationsDir, id);
  if (!info.exists) return null;
  const cached = metaIndexCache.get(info.dbPath);
  if (cached && cached.stamp === info.stamp) {
    if (cached.value.sizeBytes !== info.sizeBytes || cached.value.mtimeMs !== info.mtimeMs) {
      cached.value = { ...cached.value, sizeBytes: info.sizeBytes, mtimeMs: info.mtimeMs };
    }
    return cached.value;
  }

  let parentConversationId = '', rootConversationId = '', nestingDepth = 0, parentReferenceCount = 0, stepCount = 0, createdAtMs = null;
  if (DatabaseSync) {
    let db;
    try {
      const opened = openReadOnlyDb(info.dbPath, 500);
      db = opened.db;
      const { tables } = opened;
      if (tables.has('trajectory_metadata_blob')) {
        const blobRow = queryOneRow(db, 'SELECT data FROM trajectory_metadata_blob LIMIT 1');
        if (blobRow && blobRow[0]) {
          const parsed = decodeTrajectoryMetaBlob(blobRow[0]);
          parentConversationId = parsed.parentConversationId;
          rootConversationId = parsed.rootConversationId;
          nestingDepth = parsed.nestingDepth;
          createdAtMs = parsed.createdAtMs;
        }
      }
      if (tables.has('parent_references')) {
        const cntRow = queryOneRow(db, 'SELECT COUNT(*) FROM parent_references');
        parentReferenceCount = Number(cntRow && cntRow[0]) || 0;
      }
      if (tables.has('steps')) {
        const scRow = queryOneRow(db, 'SELECT COUNT(*) FROM steps');
        stepCount = Number(scRow && scRow[0]) || 0;
      }
    } catch {} finally {
      try { db?.close(); } catch {}
    }
  }

  const isSubagent = Boolean(
    (parentConversationId && parentConversationId !== id) ||
    (rootConversationId && rootConversationId !== id) ||
    nestingDepth >= 1 ||
    parentReferenceCount > 0
  );
  const value = {
    id, isSubagent, parentConversationId, rootConversationId, nestingDepth,
    parentReferenceCount, stepCount, createdAtMs, mtimeMs: info.mtimeMs, sizeBytes: info.sizeBytes,
  };
  lruSet(metaIndexCache, info.dbPath, { stamp: info.stamp, value }, META_INDEX_MAX);
  return value;
}

function contextSnapshot(generation, fallbackTokens = 0, latestCheckpoint = null) {
  const metadata = generation && generation.context;
  const reportedMaxTokens = metadata && metadata.maxTokens > 0 ? metadata.maxTokens : null;
  const actual = generation && generation.providerInputTokens;
  const hasActual = Number.isFinite(actual) && actual > 0;
  const estimatedUsedTokens = metadata && metadata.usedTokens != null ? metadata.usedTokens : null;
  const baseUsedTokens = hasActual ? actual : Math.max(0, estimatedUsedTokens != null ? estimatedUsedTokens : fallbackTokens);

  const sourceCats = Array.isArray(metadata && metadata.categories) ? metadata.categories : [];
  const hasTopSkills = sourceCats.some((g) => /^skills$/i.test(String((g && g.label) || '').trim()));
  const rawGroups = sourceCats
    .flatMap((group, idx) => {
      if (!group) return [];
      const normalized = { ...group, key: group.key || normalizeCategoryKey(group.label, idx), tone: group.tone || 'active' };
      if (!hasTopSkills && normalized.label === 'System Prompt' && Array.isArray(normalized.children)) {
        const skillsChild = normalized.children.find((c) => c && c.label === 'skills' && c.tokens > 0);
        if (skillsChild) {
          return [
            { ...normalized, tokens: Math.max(0, normalized.tokens - skillsChild.tokens) },
            { key: 'skills', label: 'Skills', tokens: skillsChild.tokens, tone: 'active' },
          ];
        }
      }
      return [normalized];
    })
    .filter((g) => Number.isFinite(g.tokens) && g.tokens > 0);

  const genMaxStep = Array.isArray(generation && generation.stepIndices) && generation.stepIndices.length ? Math.max(...generation.stepIndices) : -1;
  const isPostCompact = Boolean(latestCheckpoint && Number.isFinite(latestCheckpoint.stepIndex) && latestCheckpoint.stepIndex > genMaxStep && genMaxStep >= 0 && baseUsedTokens > 0);

  let usedTokens = baseUsedTokens, groups = rawGroups, compactedPending = false, preCompactUsedTokens = null, preCompactPercent = null;
  if (isPostCompact) {
    const summaryEst = Number(latestCheckpoint.summaryTokens) > 0 ? Number(latestCheckpoint.summaryTokens) : Math.min(Math.round(baseUsedTokens * 0.12), 12000);
    const nonMessages = rawGroups.filter((g) => !/^(?:chat\s+)?messages$/i.test(String(g.label || '')));
    const fixedTokens = nonMessages.length ? nonMessages.reduce((s, g) => s + Math.max(0, g.tokens), 0) : Math.min(Math.round(baseUsedTokens * 0.12), 18000);
    const estTotal = fixedTokens + summaryEst;
    if (estTotal < baseUsedTokens) {
      compactedPending = true;
      preCompactUsedTokens = baseUsedTokens;
      const baseMax = reportedMaxTokens != null && baseUsedTokens <= reportedMaxTokens ? reportedMaxTokens : null;
      preCompactPercent = baseMax ? Number(((baseUsedTokens / baseMax) * 100).toFixed(1)) : null;
      usedTokens = estTotal;
      groups = nonMessages.length ? [...nonMessages, { key: 'messages-compacted', label: 'Chat Messages', tokens: summaryEst, tone: 'active' }] : [];
    }
  }

  const maxTokens = reportedMaxTokens != null && usedTokens <= reportedMaxTokens ? reportedMaxTokens : null;
  const percent = (t) => (maxTokens ? Number(((t / maxTokens) * 100).toFixed(1)) : null);
  const total = groups.reduce((s, g) => s + Math.max(0, g.tokens), 0);

  const apportioned = groups.map((g) => (total ? (usedTokens * Math.max(0, g.tokens)) / total : 0));
  const counts = apportioned.map(Math.floor);
  const order = apportioned.map((v, index) => ({ index, remainder: v - counts[index] })).sort((a, b) => b.remainder - a.remainder);
  if (total && order.length) {
    const remaining = usedTokens - counts.reduce((a, b) => a + b, 0);
    for (let i = 0; i < remaining; i++) counts[order[i % order.length].index]++;
  }

  const categories = groups.map((group, index) => {
    const tokens = total ? counts[index] : group.tokens;
    return { ...group, reportedTokens: group.tokens, tokens, estimated: true, percent: percent(tokens) };
  });
  if (!categories.length && usedTokens > 0) {
    categories.push({ key: 'input', label: '输入上下文', tokens: usedTokens, estimated: !hasActual || compactedPending, percent: percent(usedTokens), tone: 'active' });
  }
  const freeTokens = maxTokens == null ? null : maxTokens - usedTokens;
  if (freeTokens != null) {
    categories.push({ key: 'free', label: '剩余空间', tokens: freeTokens, percent: percent(freeTokens), tone: 'free' });
  }

  return {
    usedTokens, maxTokens, reportedMaxTokens, estimatedUsedTokens,
    usedPercent: percent(usedTokens), freePercent: freeTokens == null ? null : percent(freeTokens),
    categories, compactedPending, preCompactUsedTokens, preCompactPercent,
    source: compactedPending ? 'post-compact-estimate' : hasActual ? 'provider-usage' : metadata ? 'client-estimate' : 'transcript',
  };
}

function shortModelName(name) {
  const clean = String(name || '').replace(/\s*\([^)]*\)\s*/g, ' ').trim();
  if (!clean) return 'Unknown';
  const g4 = clean.match(/^gemini[\s-]+4[\s-]+([a-z0-9]+)/i);
  if (g4) return g4[1].charAt(0).toUpperCase() + g4[1].slice(1).toLowerCase();
  const gVer = clean.match(/^gemini[\s-]+(\d+(?:\.\d+)?)[\s-]+(pro|flash)/i);
  if (gVer) return `${gVer[1]} ${gVer[2].charAt(0).toUpperCase()}${gVer[2].slice(1).toLowerCase()}`;
  const claude = clean.match(/^claude[\s-]+(opus|sonnet|haiku)(?:[\s-]+([\d.]+))?/i);
  if (claude) {
    const fam = claude[1].charAt(0).toUpperCase() + claude[1].slice(1).toLowerCase();
    return claude[2] ? `${fam} ${claude[2]}` : fam;
  }
  return clean.replace(/-(?:high|xhigh|medium|low|trial|n)$/i, '');
}

function modelContexts(generations = [], checkpointSteps = [], postCompactSnapshot = null) {
  const valid = (generations || []).filter((g) => g && g.modelName && ((Number.isFinite(g.providerInputTokens) && g.providerInputTokens > 0) || (g.context && g.context.usedTokens > 0)));
  const knownExecutionEnum = (valid.find((g) => g.executionModelEnum) || {}).executionModelEnum || null;
  const hasOrchestrator = Boolean(knownExecutionEnum) || valid.some((g) => g.role === 'execution' || g.role === 'planner' || /orchestrator/i.test(g.modelName || ''));

  const map = new Map();
  let lastKey = '';
  for (const g of valid) {
    const used = Number.isFinite(g.providerInputTokens) && g.providerInputTokens > 0 ? g.providerInputTokens : g.context.usedTokens;
    const rawMax = g.context && g.context.maxTokens > 0 ? g.context.maxTokens : null;
    const maxTokens = rawMax != null && used <= rawMax ? rawMax : null;
    const inferredRole = g.role || (knownExecutionEnum && g.modelEnum ? (g.modelEnum === knownExecutionEnum ? 'execution' : 'planner') : '');
    const role = hasOrchestrator ? (inferredRole || 'planner') : '';
    const shortName = shortModelName(g.modelName);
    const key = `${role}:${shortName.toLowerCase()}`;
    const prev = map.get(key);
    let compactions = prev ? prev.compactions : 0;
    if (prev && prev.usedTokens > 0 && used < prev.usedTokens * 0.72 && prev.usedTokens - used > 30000) compactions++;
    const resolvedMax = maxTokens != null ? maxTokens : (prev ? prev.maxTokens : null);
    map.set(key, {
      key, role, shortName, fullName: g.modelName, usedTokens: used, maxTokens: resolvedMax,
      usedPercent: resolvedMax ? Number(((used / resolvedMax) * 100).toFixed(1)) : null,
      compactions, isCurrent: false,
    });
    lastKey = key;
  }

  const models = [...map.values()].map((entry) => {
    const isCurrent = entry.key === lastKey;
    if (isCurrent && postCompactSnapshot && postCompactSnapshot.compactedPending && postCompactSnapshot.usedTokens > 0) {
      const resolvedMax = postCompactSnapshot.maxTokens != null ? postCompactSnapshot.maxTokens : entry.maxTokens;
      return { ...entry, isCurrent, usedTokens: postCompactSnapshot.usedTokens, maxTokens: resolvedMax, usedPercent: resolvedMax ? Number(((postCompactSnapshot.usedTokens / resolvedMax) * 100).toFixed(1)) : entry.usedPercent };
    }
    return { ...entry, isCurrent };
  });

  const compactions = Math.max(Array.isArray(checkpointSteps) ? checkpointSteps.length : 0, models.reduce((s, e) => s + e.compactions, 0));
  if (models.length === 1 && compactions > models[0].compactions) models[0].compactions = compactions;
  return { models, hasOrchestrator, compactions };
}

function modelKey(label) {
  return String(label || '').toLowerCase().replace(/\([^)]*\)/g, '').trim().replace(/\s+/g, '-').replace(/(claude-(?:opus|sonnet|haiku)-\d+)\.(\d+)/, '$1-$2');
}

function modelIdentity(label = '') {
  const raw = String(label || '').trim();
  const effort = raw.match(/\((low|medium|high|xhigh|extra\s+high|max|minimal|thinking)\)|[-_\s](low|medium|high|xhigh|extra\s+high|max|minimal)$/i);
  const depth = (effort && (effort[1] || effort[2]) || '').toLowerCase().replace(/^extra\s+high$/, 'xhigh');
  const orch = raw.match(/^orchestrator(?:\s*\(([^)]+)\)|\s+(.+))?$/i);
  if (orch) {
    const tail = (orch[1] || orch[2] || '').replace(/\([^)]*\)/g, '').replace(/\s+(low|medium|high|xhigh|extra\s+high|max|minimal|thinking)$/i, '').trim().toLowerCase();
    if (/claude/i.test(tail)) return { id: `orchestrator-${tail.replace(/\s+/g, '-').replace(/(claude-(?:opus|sonnet|haiku)-\d+)\.(\d+)/, '$1-$2')}`, effort: depth };
    const g4 = tail.match(/(?:gemini[\s-]*4[\s-]*)?(neon|carbon|argon|hydrogen)$/);
    const variant = g4 ? g4[1] : tail.replace(/\s+/g, '-');
    return { id: !variant || variant === 'carbon' ? 'gemini-pro-orchestrator' : `gemini-pro-orchestrator-${variant}`, effort: depth };
  }
  const id = raw.toLowerCase().replace(/\([^)]*\)/g, '').trim().replace(/\s+/g, '-').replace(/-(low|medium|high|xhigh|extra-high|max|minimal)$/, '').replace(/(claude-(?:opus|sonnet|haiku)-\d+)\.(\d+)/, '$1-$2');
  return { id: id || 'unknown', effort: depth };
}

function pricingKey(request) {
  const raw = String((request && request.model) || '').trim();
  if (/orchestrator/i.test(raw)) {
    if (request && request.role === 'execution' && /^orchestrator\b/i.test(raw)) return 'gemini-4-hydrogen';
    const claude = raw.match(/claude[\s-]*(opus|sonnet|haiku)[\s-]*(\d+)[.-](\d+)/i);
    if (claude) return `claude-${claude[1].toLowerCase()}-${claude[2]}-${claude[3]}`;
    const gFlash = raw.match(/gemini[\s-]*(\d+(?:\.\d+)?)[\s-]*flash/i);
    if (gFlash) return `gemini-${gFlash[1]}-flash`;
    for (const v of ['hydrogen', 'neon', 'argon', 'carbon']) if (new RegExp(v, 'i').test(raw)) return `gemini-4-${v}`;
    return request && request.role === 'execution' ? 'gemini-4-hydrogen' : 'gemini-4-carbon';
  }
  return modelKey(raw);
}

function estimateCost(request, rates = DEFAULT_RATES, options = {}) {
  if (!request) return null;
  const key = pricingKey(request);
  const rate = rates.find((r) => key === r.model || key.startsWith(`${r.model}-`));
  if (!rate) return null;
  const date = new Date(Number.isFinite(request.timestampMs) ? request.timestampMs : Date.now()).toISOString().slice(0, 10);
  const hasScheduled = Boolean(rate.until && rate.next);
  const active = options.pricingMode === 'standard' ? (hasScheduled ? rate.next : rate) : (hasScheduled && date >= rate.until ? rate.next : rate);
  return ((Number(request.inputTokens) || 0) * active.input + (Number(request.cacheReadTokens) || 0) * active.cache + (Number(request.outputTokens) || 0) * active.output) / 1e6;
}

function requestEvents(database, conversationId) {
  const generations = ((database && database.generations) || []).filter((g) => g && (g.modelName || g.error || g.outputTokens));
  const knownExecutionEnum = (generations.find((g) => g.executionModelEnum) || {}).executionModelEnum || null;
  const timesMap = (database && database.times instanceof Map) ? database.times : new Map();

  return generations.map((g, idx) => {
    const indices = Array.isArray(g.stepIndices) ? g.stepIndices : [];
    const created = [], finished = [];
    for (const index of indices) {
      const t = timesMap.get(index);
      if (!t) continue;
      if (Number.isFinite(t.createdMs)) created.push(t.createdMs);
      const fin = Number.isFinite(t.finishedMs) ? t.finishedMs : t.completedMs;
      if (Number.isFinite(fin)) finished.push(fin);
    }
    const timestampMs = created.length ? Math.min(...created) : null;
    const stepDurationMs = created.length && finished.length ? Math.max(0, Math.max(...finished) - Math.min(...created)) : null;
    const role = g.role || (knownExecutionEnum && g.modelEnum ? (g.modelEnum === knownExecutionEnum ? 'execution' : 'planner') : '');
    const inputTokens = Number(g.inputTokens) || 0;
    const cacheReadTokens = Number(g.cacheReadTokens) || 0;
    const outputTokens = Number(g.outputTokens) || 0;
    const thinkingTokens = Number(g.thinkingTokens) || 0;
    const responseTokens = Number(g.responseTokens) || 0;
    const ttftMs = Number.isFinite(g.ttftMs) ? g.ttftMs : null;
    const streamingMs = Number.isFinite(g.streamingMs) ? g.streamingMs : null;
    const durationMs = ttftMs != null && streamingMs != null ? ttftMs + streamingMs : null;
    const isStreamed = Boolean(streamingMs != null && streamingMs >= 500 && outputTokens >= 20);
    const tpsDurationMs = isStreamed ? streamingMs : durationMs;
    const tps = tpsDurationMs != null && tpsDurationMs > 0 ? Number(((outputTokens * 1000) / tpsDurationMs).toFixed(1)) : null;
    const wholeTps = durationMs != null && durationMs > 0 ? Number(((outputTokens * 1000) / durationMs).toFixed(1)) : null;
    const totalIn = inputTokens + cacheReadTokens;

    const event = {
      id: g.requestId || `${g.executionId || conversationId}:${g.index != null ? g.index : idx}:${timestampMs}:${g.modelName}`,
      requestId: g.requestId || '',
      conversationId,
      timestampMs,
      model: g.modelName || '',
      role,
      inputTokens, cacheReadTokens, outputTokens,
      cacheHitPercent: totalIn > 0 ? Number(((cacheReadTokens / totalIn) * 100).toFixed(1)) : null,
      thinkingTokens, responseTokens, ttftMs, streamingMs, durationMs, stepDurationMs, tpsDurationMs,
      tps, wholeTps,
      tpsMode: tps == null ? null : (isStreamed ? 'stream' : 'whole'),
      error: g.error || '',
      status: g.error ? 'error' : outputTokens > 0 ? 'success' : 'recorded',
      retries: Number(g.retries) || 0,
      retryErrors: Array.isArray(g.retryErrors) ? g.retryErrors : [],
    };
    event.costUsd = estimateCost(event);
    return event;
  });
}

// ---------------- 增量偏移扫描 transcript.jsonl（热轮询 0 I/O，冷扫描跳 98% JSON.parse） ----------------

function emptyTranscriptSummary() {
  return { transcriptTurns: 0, transcriptModel: '', transcriptInput: 0, transcriptCache: 0, transcriptOutput: 0, latestInput: 0, latestCache: 0 };
}

function accumulateTranscriptChunk(text, acc) {
  let start = 0;
  const len = text.length;
  while (start < len) {
    let end = text.indexOf('\n', start);
    if (end < 0) end = len;
    if (end > start) {
      const line = text.slice(start, end);
      const isUser = line.includes('"USER_INPUT"');
      const hasTok = !isUser && line.includes('_tokens"');
      if (isUser || hasTok) {
        try {
          const step = JSON.parse(line);
          if (step && step.type === 'USER_INPUT') {
            const content = typeof step.content === 'string' ? step.content : '';
            if (!/^Error: The stream was interrupted/i.test(content)) {
              const sel = content.match(/changed setting `Model Selection` from .*? to ([^\n]+?)\./);
              if (sel) acc.transcriptModel = sel[1].trim();
              acc.transcriptTurns++;
            }
          } else if (step && step.type === 'PLANNER_RESPONSE') {
            const inp = Number(step.input_tokens) > 0 ? Number(step.input_tokens) : 0;
            const cac = Number(step.cache_read_tokens) > 0 ? Number(step.cache_read_tokens) : 0;
            const out = Number(step.output_tokens) > 0 ? Number(step.output_tokens) : 0;
            acc.transcriptInput += inp;
            acc.transcriptCache += cac;
            acc.transcriptOutput += out;
            if (inp + cac + out > 0) { acc.latestInput = inp; acc.latestCache = cac; }
          }
        } catch {}
      }
    }
    start = end + 1;
  }
}

function readTranscriptSummary(appDataDir, conversationId) {
  if (!isValidConversationId(conversationId)) return emptyTranscriptSummary();
  const filePath = path.join(appDataDir, 'brain', conversationId, '.system_generated', 'logs', 'transcript.jsonl');
  const st = statSafe(filePath);
  if (!st || st.size === 0) return emptyTranscriptSummary();

  const cached = transcriptSummaryCache.get(filePath);
  if (cached && cached.size === st.size && cached.mtimeMs === st.mtimeMs) {
    return cached.summary;
  }

  let acc;
  let offset = 0;
  if (cached && st.size > cached.size && st.mtimeMs >= cached.mtimeMs) {
    acc = { ...cached.summary };
    offset = cached.offset;
  } else {
    acc = emptyTranscriptSummary();
    offset = 0;
  }

  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const CHUNK_SIZE = 512 * 1024;
    const buf = Buffer.allocUnsafe(Math.min(CHUNK_SIZE, Math.max(4096, st.size - offset)));
    let pos = offset;
    let carry = '';
    let lastCompleteByte = offset;
    while (pos < st.size) {
      const toRead = Math.min(buf.length, st.size - pos);
      const n = fs.readSync(fd, buf, 0, toRead, pos);
      if (n <= 0) break;
      const chunkBuf = buf.subarray(0, n);
      const lastNl = chunkBuf.lastIndexOf(0x0a);
      if (lastNl >= 0) {
        const text = carry + chunkBuf.subarray(0, lastNl + 1).toString('utf8');
        accumulateTranscriptChunk(text, acc);
        carry = chunkBuf.subarray(lastNl + 1).toString('utf8');
        lastCompleteByte = pos + lastNl + 1;
      } else {
        carry += chunkBuf.toString('utf8');
      }
      pos += n;
    }
    if (carry.trim()) {
      // 文件尾行尚未换行也尝试解析，但不推进 lastCompleteByte 以防写半行丢数
      accumulateTranscriptChunk(carry, acc);
    }
    lruSet(transcriptSummaryCache, filePath, { size: st.size, mtimeMs: st.mtimeMs, offset: lastCompleteByte, summary: acc }, TRANSCRIPT_CACHE_MAX);
    return acc;
  } catch {
    return acc;
  } finally {
    if (fd !== undefined) { try { fs.closeSync(fd); } catch {} }
  }
}

function resolveDefaultConversationId(appDataDir) {
  const convDir = path.join(appDataDir, 'conversations');
  const candidates = [];
  if (fs.existsSync(convDir)) {
    try {
      for (const name of fs.readdirSync(convDir)) {
        if (!name.endsWith('.db')) continue;
        const id = name.slice(0, -3);
        if (!isValidConversationId(id)) continue;
        const st = statSafe(path.join(convDir, name));
        if (st) candidates.push({ id, mtimeMs: st.mtimeMs });
      }
    } catch {}
  }
  candidates.sort((a, b) => b.mtimeMs - a.mtimeMs);
  for (const cand of candidates.slice(0, 24)) {
    const entry = readTrajectoryIndexEntry(convDir, cand.id);
    if (entry && !entry.isSubagent) return cand.id;
  }
  if (candidates.length) return candidates[0].id;

  const brainDir = path.join(appDataDir, 'brain');
  if (fs.existsSync(brainDir)) {
    const brainEntries = [];
    try {
      for (const dirent of fs.readdirSync(brainDir, { withFileTypes: true })) {
        if (!dirent.isDirectory() || !isValidConversationId(dirent.name)) continue;
        const st = statSafe(path.join(brainDir, dirent.name, '.system_generated', 'logs', 'transcript.jsonl'));
        if (st) brainEntries.push({ id: dirent.name, mtimeMs: st.mtimeMs });
      }
    } catch {}
    brainEntries.sort((a, b) => b.mtimeMs - a.mtimeMs);
    if (brainEntries.length) return brainEntries[0].id;
  }
  return '';
}

function isReliableStreamTps(r) {
  return Boolean(r && r.tpsMode === 'stream' && Number.isFinite(r.tps) && r.tps > 0 && r.tps <= MAX_PLAUSIBLE_STREAM_TPS && r.outputTokens > 0 && r.streamingMs > 0);
}

function summarizeSingleSession(conversationId, database, tSum) {
  const requests = database ? requestEvents(database, conversationId) : [];
  let inputTokens = 0, cacheReadTokens = 0, outputTokens = 0, costSum = 0, pricedCount = 0;
  for (const r of requests) {
    inputTokens += r.inputTokens;
    cacheReadTokens += r.cacheReadTokens;
    outputTokens += r.outputTokens;
    if (typeof r.costUsd === 'number' && Number.isFinite(r.costUsd)) { costSum += r.costUsd; pricedCount++; }
  }
  if (inputTokens + cacheReadTokens + outputTokens === 0 && tSum.transcriptInput + tSum.transcriptCache + tSum.transcriptOutput > 0) {
    inputTokens = tSum.transcriptInput;
    cacheReadTokens = tSum.transcriptCache;
    outputTokens = tSum.transcriptOutput;
  }

  const totalInput = inputTokens + cacheReadTokens;
  const totalTokens = totalInput + outputTokens;
  const cacheHitPercent = totalInput > 0 ? Number(((cacheReadTokens / totalInput) * 100).toFixed(1)) : null;

  const gens = (database && database.generations) || [];
  const validGens = gens.filter((g) => g && (g.context || g.providerInputTokens > 0));
  const latestGen = validGens.length ? validGens[validGens.length - 1] : null;
  const latestAnyGen = gens.length ? gens[gens.length - 1] : null;
  const model = (latestGen && latestGen.modelName) || (latestAnyGen && latestAnyGen.modelName) || tSum.transcriptModel || '';
  const role = (requests.length ? requests[requests.length - 1].role : '') || (latestGen && latestGen.role) || '';

  const streamedReqs = requests.filter(isReliableStreamTps);
  const totalStreamDuration = streamedReqs.reduce((s, r) => s + r.streamingMs, 0);
  const tps = totalStreamDuration > 0 ? Number(((streamedReqs.reduce((s, r) => s + r.outputTokens, 0) * 1000) / totalStreamDuration).toFixed(1)) : null;
  const latestTps = streamedReqs.length ? streamedReqs[streamedReqs.length - 1].tps : null;

  const ttfts = requests.map((r) => r.ttftMs).filter((v) => Number.isFinite(v) && v >= 0);
  const ttftSeconds = ttfts.length ? Number(((ttfts.reduce((a, b) => a + b, 0) / ttfts.length) / 1000).toFixed(2)) : null;
  const rounds = tSum.transcriptTurns > 0 ? tSum.transcriptTurns : ((database && database.userInputCount > 0) ? database.userInputCount : requests.length);

  const ctxSnap = contextSnapshot(latestGen, tSum.latestInput + tSum.latestCache, (database && database.latestCheckpoint) || null);
  const multiModel = modelContexts(gens, (database && database.checkpointSteps) || [], ctxSnap);
  const latestReq = requests.length ? requests[requests.length - 1] : null;
  const stepInput = latestReq ? (latestReq.inputTokens || 0) : (latestGen ? (latestGen.inputTokens || 0) : (tSum.latestInput || 0));
  const stepCache = latestReq ? (latestReq.cacheReadTokens || 0) : (latestGen ? (latestGen.cacheReadTokens || 0) : (tSum.latestCache || 0));
  const stepOutput = latestReq ? (latestReq.outputTokens || 0) : (latestGen ? (latestGen.outputTokens || 0) : 0);
  const stepTotal = stepInput + stepCache + stepOutput;
  const latestStep = (stepTotal > 0 || ctxSnap.usedTokens > 0)
    ? {
        model: (latestReq && latestReq.model) || model || '',
        timestampMs: latestReq && Number.isFinite(latestReq.timestampMs) ? latestReq.timestampMs : null,
        tokens: { input: stepInput, cache: stepCache, output: stepOutput, total: stepTotal },
        contextUsed: stepInput + stepCache > 0 ? stepInput + stepCache : (ctxSnap.usedTokens || 0),
        contextLimit: ctxSnap.maxTokens || (/gemini|orchestrator/i.test((latestReq && latestReq.model) || model || '') ? 1048576 : null),
      }
    : null;

  return {
    conversationId, model, role, tps, latestTps, ttftSeconds, rounds,
    totalTokens, inputTokens, cacheReadTokens, outputTokens, cacheHitPercent,
    costUsd: pricedCount > 0 ? Number(costSum.toFixed(6)) : (requests.length === 0 ? 0 : null),
    latestStep,
    context: {
      usedTokens: ctxSnap.usedTokens, maxTokens: ctxSnap.maxTokens, usedPercent: ctxSnap.usedPercent,
      categories: ctxSnap.categories, compactions: multiModel.compactions,
      compactedPending: ctxSnap.compactedPending, preCompactPercent: ctxSnap.preCompactPercent,
      models: multiModel.models, hasOrchestrator: multiModel.hasOrchestrator,
    },
  };
}

function getTrajectoryCacheStats(appDataDir, opts = {}) {
  const dir = resolveAppDataDir(appDataDir);
  loadPersistedMetaIndex(dir);
  const nowMs = Date.now();
  if (!opts.force) {
    const cached = trajectoryStatsCache.get(dir);
    if (cached && nowMs - cached.at < TRAJECTORY_STATS_TTL_MS) return cached.value;
  }

  const convDir = path.join(dir, 'conversations');
  if (!fs.existsSync(convDir)) {
    const empty = { totalBytes: 0, conversationCount: 0, subagentCount: 0, subagentBytes: 0, fileCount: 0, conversationsDir: convDir, items: [] };
    lruSet(trajectoryStatsCache, dir, { at: nowMs, value: empty }, 16);
    return empty;
  }

  let names = [];
  try { names = fs.readdirSync(convDir); } catch { names = []; }

  // 单趟 statSync 收集全部 .db/.db-wal/.db-shm 元信息，消除重复 syscall
  const trioById = new Map();
  let totalBytes = 0, fileCount = 0;
  for (const name of names) {
    let suffix = '';
    if (name.endsWith('.db')) suffix = '.db';
    else if (name.endsWith('.db-wal')) suffix = '.db-wal';
    else if (name.endsWith('.db-shm')) suffix = '.db-shm';
    else continue;

    const full = path.join(convDir, name);
    const st = statSafe(full);
    if (!st) continue;
    totalBytes += st.size;
    fileCount++;

    const id = name.slice(0, -suffix.length);
    if (!isValidConversationId(id)) continue;
    let rec = trioById.get(id);
    if (!rec) {
      rec = { dbPath: path.join(convDir, `${id}.db`), exists: false, dbMtime: 0, dbSize: 0, walMtime: 0, walSize: 0, sizeBytes: 0 };
      trioById.set(id, rec);
    }
    rec.sizeBytes += st.size;
    if (suffix === '.db') { rec.exists = true; rec.dbMtime = st.mtimeMs; rec.dbSize = st.size; }
    else if (suffix === '.db-wal') { rec.walMtime = st.mtimeMs; rec.walSize = st.size; }
  }

  let subagentCount = 0, subagentBytes = 0, newlyScanned = 0;
  const items = [];
  for (const [id, rec] of trioById.entries()) {
    if (!rec.exists) continue;
    const stamp = `${rec.dbMtime}:${rec.dbSize}|${rec.walSize || rec.walMtime ? `${rec.walMtime}:${rec.walSize}` : ''}`;
    const preInfo = { dbPath: rec.dbPath, exists: true, stamp, mtimeMs: Math.max(rec.dbMtime, rec.walMtime), sizeBytes: rec.sizeBytes };
    const hadCache = metaIndexCache.get(rec.dbPath)?.stamp === stamp;
    const entry = readTrajectoryIndexEntry(convDir, id, preInfo);
    if (!hadCache) newlyScanned++;
    if (!entry) continue;
    if (entry.isSubagent) { subagentCount++; subagentBytes += entry.sizeBytes; }
    items.push({
      conversationId: id, bytes: entry.sizeBytes, isSubagent: entry.isSubagent,
      parentConversationId: entry.parentConversationId, rootConversationId: entry.rootConversationId,
      nestingDepth: entry.nestingDepth, mtimeMs: entry.mtimeMs,
    });
  }

  items.sort((a, b) => b.bytes - a.bytes);
  if (newlyScanned > 0) schedulePersistMeta(dir, newlyScanned >= 32);

  const result = { totalBytes, conversationCount: items.length, subagentCount, subagentBytes, fileCount, conversationsDir: convDir, items };
  lruSet(trajectoryStatsCache, dir, { at: nowMs, value: result }, 16);
  return result;
}

function getConversationTelemetry(appDataDir, conversationId, opts = {}) {
  const dir = resolveAppDataDir(appDataDir);
  const strict = Boolean(opts && opts.strict);
  const resolvedId = conversationId ? (isValidConversationId(conversationId) ? conversationId : '') : (strict ? '' : resolveDefaultConversationId(dir));
  const cacheStats = getTrajectoryCacheStats(dir);

  if (!resolvedId) {
    return {
      conversationId: '', model: '', role: '', tps: null, latestTps: null, ttftSeconds: null,
      rounds: 0, totalTokens: 0, inputTokens: 0, cacheReadTokens: 0, outputTokens: 0,
      cacheHitPercent: null, costUsd: 0,
      context: { usedTokens: 0, maxTokens: null, usedPercent: null, categories: [], compactions: 0, compactedPending: false, preCompactPercent: null, models: [], hasOrchestrator: false },
      subagents: [], cacheSizeBytes: cacheStats.totalBytes,
    };
  }

  const convDir = path.join(dir, 'conversations');
  const mainDbStamp = dbStamp(path.join(convDir, `${resolvedId}.db`));
  const mainTpPath = path.join(dir, 'brain', resolvedId, '.system_generated', 'logs', 'transcript.jsonl');
  const mainTpStat = statSafe(mainTpPath);
  const mainKey = `${dir}|${resolvedId}|${mainDbStamp}|${mainTpStat ? `${mainTpStat.mtimeMs}:${mainTpStat.size}` : ''}`;
  let summary = sessionSummaryCache.get(mainKey);
  if (!summary) {
    const database = readDatabase(dir, resolvedId);
    const tSum = readTranscriptSummary(dir, resolvedId);
    summary = summarizeSingleSession(resolvedId, database, tSum);
    lruSet(sessionSummaryCache, mainKey, summary, 16);
  }

  const subagents = [];
  const relatedSubItems = cacheStats.items.filter(
    (item) => item.isSubagent && item.conversationId !== resolvedId && (item.parentConversationId === resolvedId || item.rootConversationId === resolvedId)
  );
  let newSubs = 0;
  for (const subItem of relatedSubItems.slice(0, 64)) {
    const subDbPath = path.join(convDir, `${subItem.conversationId}.db`);
    const subStamp = dbStamp(subDbPath);
    const cacheKey = `${subDbPath}|${subItem.bytes}`;
    const cachedSub = subagentSummaryCache.get(cacheKey);
    if (cachedSub && cachedSub.stamp === subStamp) {
      subagents.push(cachedSub.value);
      continue;
    }
    const subDb = readDatabase(dir, subItem.conversationId, { cache: false });
    const subTSum = (subDb && subDb.generations.length > 0 && subDb.userInputCount > 0)
      ? emptyTranscriptSummary()
      : readTranscriptSummary(dir, subItem.conversationId);
    const subSummary = summarizeSingleSession(subItem.conversationId, subDb, subTSum);
    const entry = {
      conversationId: subItem.conversationId, model: subSummary.model, shortModel: shortModelName(subSummary.model),
      role: subSummary.role, rounds: subSummary.rounds, totalTokens: subSummary.totalTokens,
      inputTokens: subSummary.inputTokens, cacheReadTokens: subSummary.cacheReadTokens, outputTokens: subSummary.outputTokens,
      cacheHitPercent: subSummary.cacheHitPercent, costUsd: subSummary.costUsd, tps: subSummary.tps,
      usedTokens: subSummary.context.usedTokens, maxTokens: subSummary.context.maxTokens, usedPercent: subSummary.context.usedPercent,
      nestingDepth: subItem.nestingDepth, sizeBytes: subItem.bytes,
    };
    lruSet(subagentSummaryCache, cacheKey, { stamp: subStamp, value: entry }, SUBAGENT_SUMMARY_CACHE_MAX);
    newSubs++;
    subagents.push(entry);
  }
  if (newSubs > 0) schedulePersistMeta(dir, newSubs >= 8);

  return { ...summary, subagents, cacheSizeBytes: cacheStats.totalBytes };
}

function dateRange(preset = 'all', now = Date.now(), custom = {}) {
  const end = Number.isFinite(now) ? now : Date.now();
  const startDate = new Date(end);
  startDate.setHours(0, 0, 0, 0);
  if (preset === 'today') return { start: +startDate, end: end + 1 };
  if (preset === '24h') return { start: end - DAY_MS, end: end + 1 };
  if (preset === 'yesterday') { const until = +startDate; startDate.setDate(startDate.getDate() - 1); return { start: +startDate, end: until }; }
  if (preset === 'week') { startDate.setDate(startDate.getDate() - ((startDate.getDay() + 6) % 7)); return { start: +startDate, end: end + 1 }; }
  if (preset === 'month') { startDate.setDate(1); return { start: +startDate, end: end + 1 }; }
  if (preset === '30d') { startDate.setDate(startDate.getDate() - 29); return { start: +startDate, end: end + 1 }; }
  if (preset === 'custom' && custom && custom.start && custom.end) {
    const a = Date.parse(`${custom.start}T00:00:00`);
    const bDate = new Date(`${custom.end}T00:00:00`);
    bDate.setDate(bDate.getDate() + 1);
    if (!Number.isFinite(a) || !Number.isFinite(+bDate)) return { start: end - DAY_MS, end: end + 1 };
    if (a < +bDate) return { start: a, end: +bDate };
    const until = new Date(a);
    until.setDate(until.getDate() + 1);
    return { start: +new Date(`${custom.end}T00:00:00`), end: +until };
  }
  return { start: -Infinity, end: Infinity };
}

function annotateCacheAnomalies(requests = [], { maxGapMs = 180_000, minPrevCache = 4000, minPrevHit = 50, minCurInput = 4000, minMissedInput = 16000, minKeepRatio = 0.6 } = {}) {
  const anomalies = new Map();
  if (!Array.isArray(requests) || !requests.length) return anomalies;
  const ordered = requests
    .filter((r) => r && r.conversationId && Number.isFinite(r.timestampMs) && r.status !== 'error')
    .slice()
    .sort((a, b) => a.timestampMs - b.timestampMs || String(a.id || '').localeCompare(String(b.id || '')));

  const cachedModels = new Set();
  for (const r of ordered) if ((r.cacheReadTokens || 0) > 0) cachedModels.add(modelIdentity(r.model).id);

  const lastByKey = new Map();
  for (const r of ordered) {
    const modelId = modelIdentity(r.model).id;
    const key = `${r.conversationId}::${modelId}`;
    const curIn = r.inputTokens || 0, curCache = r.cacheReadTokens || 0, curTotalIn = curIn + curCache;
    const curHit = curTotalIn > 0 ? Number(((curCache / curTotalIn) * 100).toFixed(1)) : null;
    const prev = lastByKey.get(key);
    let anomalous = false;

    if (prev && curHit != null && curTotalIn >= minCurInput && curTotalIn >= prev.totalIn * minKeepRatio) {
      const gapMs = r.timestampMs - prev.timestampMs;
      if (gapMs >= 0 && gapMs <= maxGapMs) {
        if (prev.cache >= minPrevCache && prev.hit >= minPrevHit) {
          if (curCache === 0) {
            anomalies.set(r.id, { kind: 'cleared', gapMs, prevHit: prev.hit, curHit: 0, prevCache: prev.cache, curCache: 0, prevTotalIn: prev.totalIn });
            anomalous = true;
          } else if (prev.hit - curHit >= 40 && curHit < 20 && curCache < prev.cache * 0.5) {
            anomalies.set(r.id, { kind: 'dropped', gapMs, prevHit: prev.hit, curHit, prevCache: prev.cache, curCache, prevTotalIn: prev.totalIn });
            anomalous = true;
          }
        } else if (curCache === 0 && cachedModels.has(modelId) && (prev.anomalous || prev.totalIn >= minMissedInput)) {
          anomalies.set(r.id, { kind: 'missed', gapMs, prevHit: prev.hit, curHit: 0, prevCache: prev.cache, curCache: 0, prevTotalIn: prev.totalIn });
          anomalous = true;
        }
      }
    }
    if (curTotalIn >= 2000 && curHit != null) {
      lastByKey.set(key, { timestampMs: r.timestampMs, cache: curCache, hit: curHit, totalIn: curTotalIn, anomalous });
    }
  }
  return anomalies;
}

function formatLocalDateKey(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function collectAllRequests(dir, { force = false, minMtimeMs = -Infinity } = {}) {
  loadPersistedEventsIndex(dir);
  const fullScanNeeded = !Number.isFinite(minMtimeMs);
  if (
    !force &&
    dashboardCache &&
    dashboardCache.dir === dir &&
    Date.now() - dashboardCache.at < DASHBOARD_RAW_TTL_MS &&
    (dashboardCache.full || (!fullScanNeeded && dashboardCache.minMtimeMs <= minMtimeMs))
  ) {
    return dashboardCache;
  }

  if (fileEventsCacheDir !== dir) {
    fileEventsCache.clear();
    fileEventsCacheDir = dir;
  }

  const convDir = path.join(dir, 'conversations');
  let files = [];
  try { files = fs.readdirSync(convDir).filter((name) => /^[\w-]+\.db$/.test(name)); } catch { files = []; }

  const activeFiles = new Set(files);
  for (const cachedFile of fileEventsCache.keys()) {
    if (!activeFiles.has(cachedFile)) fileEventsCache.delete(cachedFile);
  }

  const unique = new Map();
  let newlyScanned = 0;
  for (const file of files) {
    const id = file.slice(0, -3);
    const dbPath = path.join(convDir, file);
    const sDb = statSafe(dbPath);
    if (!sDb) continue;
    const sWal = statSafe(`${dbPath}-wal`);
    const latestMtime = Math.max(sDb.mtimeMs, sWal ? sWal.mtimeMs : 0);
    if (!fullScanNeeded && latestMtime < minMtimeMs) continue;

    const stamp = `${sDb.mtimeMs}:${sDb.size}|${sWal ? `${sWal.mtimeMs}:${sWal.size}` : ''}`;
    let cached = fileEventsCache.get(file);
    if (!cached || cached.stamp !== stamp) {
      cached = { stamp, events: readDatabaseEventsLite(dir, id, stamp) };
      fileEventsCache.set(file, cached);
      newlyScanned++;
    }
    for (const event of cached.events) {
      if (!unique.has(event.id)) unique.set(event.id, event);
    }
  }

  if (newlyScanned > 0) schedulePersistEvents(dir, newlyScanned >= 32);
  const requests = [...unique.values()].sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0));
  const entry = { dir, at: Date.now(), requests, full: fullScanNeeded, minMtimeMs };
  if (fullScanNeeded || !dashboardCache || dashboardCache.dir !== dir || !dashboardCache.full) {
    dashboardCache = entry;
    dashboardResultCache.clear();
  }
  return entry;
}

function getUsageDashboard(appDataDir, opts = {}) {
  const dir = resolveAppDataDir(appDataDir);
  const preset = opts.range || opts.preset || 'all';
  const hasExplicitNow = Number.isFinite(opts.now);
  const now = hasExplicitNow ? opts.now : Date.now();
  const pricingMode = opts.pricingMode === 'standard' ? 'standard' : 'promo';
  const includeRequests = opts.includeRequests !== false;
  const includeAnomalies = opts.includeAnomalies !== false;
  const recentCallsLimit = Number.isInteger(opts.recentCallsLimit) && opts.recentCallsLimit > 0 ? opts.recentCallsLimit : 150;

  const range = dateRange(preset, now, { start: opts.start, end: opts.end });
  // 当仅需局部时间段且无需跨全史异常检测时，按 mtime 剪枝，跳过 85%+ 远古库！
  const minMtimeMs = (!includeAnomalies && !hasExplicitNow && preset !== 'all' && Number.isFinite(range.start))
    ? range.start - 60_000
    : -Infinity;

  const rawEntry = collectAllRequests(dir, { force: opts.force === true, minMtimeMs });
  const hasCustomAnomalyOpts = Boolean(opts.anomalyOptions && Object.keys(opts.anomalyOptions).length > 0);
  const resultCacheKey = !hasCustomAnomalyOpts
    ? `${dir}|${preset}|${opts.start || ''}|${opts.end || ''}|${pricingMode}|${includeRequests ? 1 : 0}|${includeAnomalies ? 1 : 0}|${recentCallsLimit}|${hasExplicitNow ? now : ''}`
    : '';

  if (resultCacheKey && !opts.force) {
    const cachedResult = dashboardResultCache.get(resultCacheKey);
    if (cachedResult && cachedResult.sourceAt === rawEntry.at) return cachedResult.value;
  }

  const allRaw = rawEntry.requests;
  const anomalyMap = includeAnomalies ? annotateCacheAnomalies(allRaw, opts.anomalyOptions || {}) : null;
  const selected = preset === 'all'
    ? allRaw
    : allRaw.filter((r) => Number.isFinite(r.timestampMs) && r.timestampMs >= range.start && r.timestampMs < range.end);

  const daysMap = new Map();
  const modelsMap = new Map();
  let totalInput = 0, totalCache = 0, totalOutput = 0, costSum = 0, pricedCount = 0;
  const enrichedRequests = includeRequests ? [] : null;
  const cacheAnomalies = [];
  const errors = [];

  for (const r of selected) {
    const rCostUsd = pricingMode === 'promo'
      ? (r.costUsd !== undefined ? r.costUsd : estimateCost(r, DEFAULT_RATES, { pricingMode }))
      : estimateCost(r, DEFAULT_RATES, { pricingMode });
    const anomaly = anomalyMap ? (anomalyMap.get(r.id) || null) : null;

    if (includeRequests) enrichedRequests.push({ ...r, costUsd: rCostUsd, cacheAnomaly: anomaly });
    if (anomaly) cacheAnomalies.push({ requestId: r.id, conversationId: r.conversationId, model: r.model, timestampMs: r.timestampMs, ...anomaly });
    if (r.error) errors.push(includeRequests ? enrichedRequests[enrichedRequests.length - 1] : { ...r, costUsd: rCostUsd, cacheAnomaly: anomaly });
    if (r.retryErrors && r.retryErrors.length) {
      for (let i = 0; i < r.retryErrors.length; i++) {
        const err = r.retryErrors[i];
        if (err && String(err).trim() && err !== r.error) {
          errors.push({ ...r, costUsd: rCostUsd, cacheAnomaly: anomaly, id: `${r.id}:retry:${i}`, status: 'error', error: err });
        }
      }
    }

    const inTok = r.inputTokens || 0, cacheTok = r.cacheReadTokens || 0, outTok = r.outputTokens || 0;
    const tokTotal = inTok + cacheTok + outTok;
    totalInput += inTok; totalCache += cacheTok; totalOutput += outTok;
    if (typeof rCostUsd === 'number' && Number.isFinite(rCostUsd)) { costSum += rCostUsd; pricedCount++; }

    if (Number.isFinite(r.timestampMs)) {
      const dateKey = formatLocalDateKey(r.timestampMs);
      let day = daysMap.get(dateKey);
      if (!day) {
        day = {
          date: dateKey, requests: 0, tokens: 0,
          inputTokens: 0, cacheReadTokens: 0, outputTokens: 0,
          _convs: new Set(),
        };
        daysMap.set(dateKey, day);
      }
      day.requests++;
      day.tokens += tokTotal;
      day.inputTokens += inTok;
      day.cacheReadTokens += cacheTok;
      day.outputTokens += outTok;
      if (r.conversationId) day._convs.add(r.conversationId);
    }

    const { id: modelId } = modelIdentity(r.model);
    let m = modelsMap.get(modelId);
    if (!m) {
      m = { id: modelId, name: r.model || modelId, requests: 0, success: 0, errors: 0, tokens: 0, inputTokens: 0, cacheReadTokens: 0, outputTokens: 0, costSum: 0, priced: 0, speedOutput: 0, speedDuration: 0, peakTps: null };
      modelsMap.set(modelId, m);
    }
    m.requests++; m.tokens += tokTotal; m.inputTokens += inTok; m.cacheReadTokens += cacheTok; m.outputTokens += outTok;
    if (r.status === 'success') m.success++;
    if (r.status === 'error') m.errors++;
    if (typeof rCostUsd === 'number' && Number.isFinite(rCostUsd)) { m.costSum += rCostUsd; m.priced++; }
    if (isReliableStreamTps(r)) {
      m.speedOutput += outTok; m.speedDuration += r.streamingMs;
      m.peakTps = m.peakTps == null ? r.tps : Math.max(m.peakTps, r.tps);
    }
  }

  const totalIn = totalInput + totalCache;
  const days = [...daysMap.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => ({
      date: d.date,
      requests: d.requests,
      tokens: d.tokens,
      inputTokens: d.inputTokens,
      cacheReadTokens: d.cacheReadTokens,
      outputTokens: d.outputTokens,
      newAndOutputTokens: d.inputTokens + d.outputTokens,
      conversations: d._convs.size,
    }));
  const models = [...modelsMap.values()]
    .map((m) => {
      const mIn = m.inputTokens + m.cacheReadTokens;
      return {
        id: m.id, name: m.name, requests: m.requests, success: m.success, errors: m.errors,
        tokens: m.tokens, inputTokens: m.inputTokens, cacheReadTokens: m.cacheReadTokens, outputTokens: m.outputTokens,
        cacheHitPercent: mIn > 0 ? Number(((m.cacheReadTokens / mIn) * 100).toFixed(1)) : null,
        costUsd: m.priced > 0 ? Number(m.costSum.toFixed(6)) : null,
        avgTps: m.speedDuration > 0 ? Number(((m.speedOutput * 1000) / m.speedDuration).toFixed(1)) : null,
        peakTps: m.peakTps != null ? Number(m.peakTps.toFixed(1)) : null,
      };
    })
    .sort((a, b) => b.tokens - a.tokens || a.id.localeCompare(b.id));

  const recentCalls = selected.slice(0, recentCallsLimit).map((r) => {
    const inputTokens = Number(r.inputTokens) || 0, cacheReadTokens = Number(r.cacheReadTokens) || 0;
    const outputTokens = Number(r.outputTokens) || 0, thinkingTokens = Number(r.thinkingTokens) || 0, responseTokens = Number(r.responseTokens) || 0;
    const ttftMs = Number.isFinite(r.ttftMs) && r.ttftMs >= 0 ? Math.round(r.ttftMs) : null;
    const streamingMs = Number.isFinite(r.streamingMs) && r.streamingMs >= 0 ? Math.round(r.streamingMs) : null;
    const durationMs = Number.isFinite(r.ttftMs) && Number.isFinite(r.streamingMs)
      ? Math.round(r.ttftMs + r.streamingMs)
      : (Number.isFinite(r.stepDurationMs) && r.stepDurationMs > 0 ? Math.round(r.stepDurationMs) : null);
    const totalInCall = inputTokens + cacheReadTokens;
    const error = r.error || '';
    return {
      timestampMs: Number.isFinite(r.timestampMs) ? Math.round(r.timestampMs) : null,
      model: r.model || '', provider: 'Antigravity', ttftMs, streamingMs, durationMs,
      tps: isReliableStreamTps(r) ? r.tps : null,
      inputTokens, cacheReadTokens, cacheWriteTokens: 0, thinkingTokens, outputTokens, responseTokens,
      cacheHitRate: totalInCall > 0 ? Number(((cacheReadTokens / totalInCall) * 100).toFixed(1)) : null,
      status: error ? 'error' : 'ok', error, retries: Number(r.retries) || 0,
      conversationId: r.conversationId || '', requestId: r.requestId || r.id || '',
    };
  });

  const outErrors = includeRequests
    ? errors
    : errors.slice(0, 50).map((e) => ({ id: e.id, conversationId: e.conversationId, timestampMs: e.timestampMs, model: e.model, status: 'error', error: String(e.error || '').slice(0, 240), retries: e.retries || 0 }));

  const result = {
    range: preset, totalRequests: selected.length, totalErrors: errors.length,
    totalTokens: totalIn + totalOutput, inputTokens: totalInput, cacheReadTokens: totalCache, outputTokens: totalOutput,
    cacheHitPercent: totalIn > 0 ? Number(((totalCache / totalIn) * 100).toFixed(1)) : null,
    costUsd: pricedCount > 0 ? Number(costSum.toFixed(6)) : (selected.length === 0 ? 0 : null),
    days, models, requests: includeRequests ? enrichedRequests : [], recentCalls, errors: outErrors, cacheAnomalies, updatedAtMs: Date.now(),
  };

  if (resultCacheKey) lruSet(dashboardResultCache, resultCacheKey, { sourceAt: rawEntry.at, value: result }, DASHBOARD_RESULT_CACHE_MAX);
  return result;
}

function getPetUsageSummary(appDataDir, opts = {}) {
  const dir = resolveAppDataDir(appDataDir);
  const now = Number.isFinite(opts.now) ? opts.now : Date.now();
  const dash = getUsageDashboard(dir, {
    range: '30d',
    now,
    force: opts.force === true,
    includeRequests: false,
    includeAnomalies: false,
    recentCallsLimit: 1,
  });

  const dayByDate = new Map();
  for (const d of dash.days || []) {
    if (d && d.date) dayByDate.set(d.date, d);
  }

  const todayDate = new Date(now);
  todayDate.setHours(0, 0, 0, 0);
  const todayKey = formatLocalDateKey(+todayDate);
  const last15Days = [];
  let last15TotalTokens = 0;
  let last15MaxTokens = 0;

  for (let i = 14; i >= 0; i--) {
    const dt = new Date(+todayDate);
    dt.setDate(dt.getDate() - i);
    const key = formatLocalDateKey(+dt);
    const shortLabel = `${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const hit = dayByDate.get(key);
    const totalTokens = hit ? Number(hit.tokens) || 0 : 0;
    const cacheRead = hit ? Number(hit.cacheReadTokens) || 0 : 0;
    const newAndOutputTokens = hit
      ? Number(hit.newAndOutputTokens ?? ((Number(hit.inputTokens) || 0) + (Number(hit.outputTokens) || 0))) || 0
      : 0;
    const steps = hit ? Number(hit.requests) || 0 : 0;
    const conversations = hit ? Number(hit.conversations) || 0 : 0;
    last15TotalTokens += totalTokens;
    if (totalTokens > last15MaxTokens) last15MaxTokens = totalTokens;
    last15Days.push({
      date: key,
      shortLabel,
      isToday: key === todayKey,
      totalTokens,
      newAndOutputTokens,
      cacheRead,
      steps,
      conversations,
    });
  }

  const todayBucket = dayByDate.get(todayKey);
  const todayTokens = {
    prompt: todayBucket ? Number(todayBucket.inputTokens) || 0 : 0,
    cache: todayBucket ? Number(todayBucket.cacheReadTokens) || 0 : 0,
    output: todayBucket ? Number(todayBucket.outputTokens) || 0 : 0,
    total: todayBucket ? Number(todayBucket.tokens) || 0 : 0,
  };
  const todaySteps = todayBucket ? Number(todayBucket.requests) || 0 : 0;

  // 优先与底栏 512K 试管共用同一当前活跃会话的真实上下文（含压缩估算与真实 maxTokens），杜绝被后台子代理或写死 1M 上限污染
  const convId = typeof opts.conversationId === 'string' && opts.conversationId.trim() ? opts.conversationId.trim() : undefined;
  const strict = Boolean(opts.strict);
  let latest = null;
  if (convId || !strict) {
    const convTel = getConversationTelemetry(dir, convId, { strict });
    if (convTel && (convTel.latestStep || (convTel.context && convTel.context.usedTokens > 0))) {
      const st = convTel.latestStep || null;
      const ctxUsed = convTel.context && Number.isFinite(convTel.context.usedTokens) && convTel.context.usedTokens > 0
        ? convTel.context.usedTokens
        : (st ? st.contextUsed : 0);
      const ctxLimit = (convTel.context && Number.isFinite(convTel.context.maxTokens) && convTel.context.maxTokens > 0)
        ? convTel.context.maxTokens
        : (st && st.contextLimit ? st.contextLimit : null);
      const usedPct = (convTel.context && typeof convTel.context.usedPercent === 'number' && Number.isFinite(convTel.context.usedPercent))
        ? convTel.context.usedPercent
        : (ctxLimit && ctxUsed !== null ? Number(Math.min(100, (100 * ctxUsed) / ctxLimit).toFixed(1)) : null);
      latest = {
        conversationId: convTel.conversationId || '',
        model: (st && st.model) || convTel.model || '',
        timestampMs: st ? st.timestampMs : null,
        tokens: st ? st.tokens : { input: 0, cache: 0, output: 0, total: ctxUsed },
        contextUsed: ctxUsed,
        contextLimit: ctxLimit,
        usedPercent: usedPct,
        compactedPending: Boolean(convTel.context && convTel.context.compactedPending),
      };
    }
  }
  if (!latest && !strict) {
    const latestCall = Array.isArray(dash.recentCalls) && dash.recentCalls.length ? dash.recentCalls[0] : null;
    if (latestCall) {
      const inp = Number(latestCall.inputTokens) || 0;
      const cac = Number(latestCall.cacheReadTokens) || 0;
      const out = Number(latestCall.outputTokens) || 0;
      latest = {
        conversationId: latestCall.conversationId || '',
        model: latestCall.model || '',
        timestampMs: latestCall.timestampMs ?? null,
        tokens: { input: inp, cache: cac, output: out, total: inp + cac + out },
        contextUsed: inp + cac,
        contextLimit: /gemini|orchestrator/i.test(latestCall.model || '') ? 512000 : null,
        usedPercent: null,
        compactedPending: false,
      };
    }
  }

  return {
    todayTokens,
    todaySteps,
    latest,
    activity: {
      last15Days,
      last15TotalTokens,
      last15MaxTokens,
    },
    updatedAtMs: dash.updatedAtMs || Date.now(),
  };
}

// ---------------- 全文对话检索 ----------------

function extractUserPrompt(raw) {
  const text = typeof raw === 'string' ? raw : '';
  const m = text.match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/);
  return (m ? m[1] : text).trim();
}

function parseToolArgString(val) {
  if (typeof val !== 'string') return '';
  if (val.startsWith('"')) { try { return String(JSON.parse(val)); } catch { return val; } }
  return val;
}

function readTranscriptTail(filePath, size, maxFileBytes, tailBytes) {
  if (size <= maxFileBytes) return fs.readFileSync(filePath, 'utf8');
  let fd;
  try {
    const length = Math.min(size, tailBytes);
    const offset = Math.max(0, size - length);
    fd = fs.openSync(filePath, 'r');
    const buf = Buffer.allocUnsafe(length);
    const chunk = buf.subarray(0, fs.readSync(fd, buf, 0, length, offset)).toString('utf8');
    if (offset === 0) return chunk;
    const nl = chunk.indexOf('\n');
    return nl >= 0 ? chunk.slice(nl + 1) : chunk;
  } finally {
    if (fd !== undefined) { try { fs.closeSync(fd); } catch {} }
  }
}

function buildSnippet(source, needleLower, maxChars = 200) {
  const clean = String(source || '').replace(/\r\n/g, '\n').replace(/\s+/g, ' ').trim();
  if (!clean) return null;
  const idx = clean.toLowerCase().indexOf(needleLower);
  if (idx < 0) return null;
  const half = Math.max(24, Math.floor((maxChars - needleLower.length) / 2));
  let start = Math.max(0, idx - half);
  const end = Math.min(clean.length, start + maxChars);
  if (end - start < maxChars && start > 0) start = Math.max(0, end - maxChars);
  const prefix = start > 0 ? '…' : '', suffix = end < clean.length ? '…' : '';
  const snippet = prefix + clean.slice(start, end) + suffix;
  const matchIndex = prefix.length + (idx - start);
  const matchLength = needleLower.length;
  return {
    snippet, matchIndex, matchLength,
    highlight: { before: snippet.slice(0, matchIndex), match: snippet.slice(matchIndex, matchIndex + matchLength), after: snippet.slice(matchIndex + matchLength) },
  };
}

function extractSearchCandidates(step, needleLower, scope) {
  const out = [];
  if (!step || typeof step !== 'object') return out;
  const wantText = scope === 'all' || scope === 'text';
  const wantCode = scope === 'all' || scope === 'code';

  const scanFences = (txt) => {
    FENCE_RE.lastIndex = 0;
    let m;
    while ((m = FENCE_RE.exec(txt)) !== null) {
      const block = m[1].trim();
      if (block && block.toLowerCase().includes(needleLower)) out.push({ kind: 'code', text: block, copyText: block.slice(0, 600) });
    }
  };

  if (step.type === 'USER_INPUT') {
    const prompt = extractUserPrompt(step.content);
    if (!prompt || /^Error: The stream was interrupted/i.test(prompt)) return out;
    if (wantCode) scanFences(prompt);
    if (wantText && prompt.toLowerCase().includes(needleLower)) out.push({ kind: 'prompt', text: prompt, copyText: '' });
  } else if (step.type === 'PLANNER_RESPONSE') {
    if (wantCode && Array.isArray(step.tool_calls)) {
      for (const call of step.tool_calls) {
        if (call && /run_command/.test(String(call.name || ''))) {
          const cmd = parseToolArgString(call.args && call.args.CommandLine).trim();
          if (cmd && cmd.toLowerCase().includes(needleLower)) out.push({ kind: 'command', text: cmd, copyText: cmd.slice(0, 600) });
        }
      }
    }
    const content = typeof step.content === 'string' ? step.content : '';
    if (content) {
      if (wantCode) scanFences(content);
      if (wantText && content.toLowerCase().includes(needleLower)) out.push({ kind: 'response', text: content, copyText: '' });
    }
  } else if (step.type === 'GENERIC' && wantCode) {
    const raw = typeof step.content === 'string' ? step.content : '';
    if (raw && raw.toLowerCase().includes(needleLower)) {
      const markerIdx = raw.indexOf('Command output:');
      const body = (markerIdx >= 0 ? raw.slice(markerIdx + 15) : raw).trim();
      if (body && body.toLowerCase().includes(needleLower)) out.push({ kind: 'output', text: body, copyText: body.slice(0, 600) });
    }
  }
  return out;
}

function searchTranscripts(appDataDir, query, opts = {}) {
  const dir = resolveAppDataDir(appDataDir);
  const rawQuery = typeof query === 'string' ? query.trim() : '';
  const scope = opts.scope === 'text' || opts.scope === 'code' ? opts.scope : 'all';
  if (!rawQuery || (!/[^\x00-\x7f]/.test(rawQuery) && rawQuery.length < 2)) {
    return { query: rawQuery, scope, results: [], scannedConversations: 0, truncated: false };
  }
  const brainDir = path.join(dir, 'brain');
  if (!fs.existsSync(brainDir)) return { query: rawQuery, scope, results: [], scannedConversations: 0, truncated: false };

  const maxConversations = Number.isInteger(opts.maxConversations) && opts.maxConversations > 0 ? opts.maxConversations : 250;
  const maxResults = Number.isInteger(opts.maxResults) && opts.maxResults > 0 ? Math.min(100, opts.maxResults) : 40;
  const maxPerConversation = Number.isInteger(opts.maxPerConversation) && opts.maxPerConversation > 0 ? opts.maxPerConversation : 3;
  const maxFileBytes = Number.isInteger(opts.maxFileBytes) && opts.maxFileBytes > 0 ? opts.maxFileBytes : 8 * 1024 * 1024;
  const tailBytes = Number.isInteger(opts.tailBytes) && opts.tailBytes > 0 ? opts.tailBytes : 4 * 1024 * 1024;
  const excluded = new Set(Array.isArray(opts.excludeIds) ? opts.excludeIds.filter(isValidConversationId) : []);

  let entries = [], truncated = false;
  const idList = Array.isArray(opts.conversationIds)
    ? [...new Set(opts.conversationIds.filter(isValidConversationId))].slice(0, 500)
    : (() => {
        try { return fs.readdirSync(brainDir, { withFileTypes: true }).filter((d) => d.isDirectory() && isValidConversationId(d.name)).map((d) => d.name); }
        catch { return []; }
      })();

  for (const id of idList) {
    if (excluded.has(id)) continue;
    const filePath = path.join(brainDir, id, '.system_generated', 'logs', 'transcript.jsonl');
    const st = statSafe(filePath);
    if (st && st.size > 0) entries.push({ id, filePath, mtimeMs: st.mtimeMs, size: st.size });
  }
  entries.sort((a, b) => b.mtimeMs - a.mtimeMs);
  if (entries.length > maxConversations) { entries = entries.slice(0, maxConversations); truncated = true; }

  const needleLower = rawQuery.toLowerCase();
  const results = [];
  let scannedConversations = 0;

  for (const entry of entries) {
    if (results.length >= maxResults) { truncated = true; break; }
    scannedConversations++;
    let content;
    try { content = readTranscriptTail(entry.filePath, entry.size, maxFileBytes, tailBytes); } catch { continue; }
    if (!content || !content.toLowerCase().includes(needleLower)) continue;

    let turnNumber = 0, stepIndexStart = 0, fallbackTitle = '', currentTurnSummary = '';
    const convMatches = [];
    for (const line of content.split('\n')) {
      if (!line) continue;
      const isUserHint = line.includes('"USER_INPUT"');
      const hasMatchHint = line.toLowerCase().includes(needleLower);
      if (!isUserHint && !hasMatchHint) continue;
      let step;
      try { step = JSON.parse(line); } catch { continue; }
      if (step && step.type === 'USER_INPUT') {
        const prompt = extractUserPrompt(step.content);
        if (prompt && !/^Error: The stream was interrupted/i.test(prompt)) {
          turnNumber++;
          stepIndexStart = Number.isInteger(step.step_index) ? step.step_index : 0;
          currentTurnSummary = prompt.split('\n')[0].slice(0, 80);
          if (!fallbackTitle) fallbackTitle = currentTurnSummary;
        }
      }
      if (!hasMatchHint) continue;
      const candidates = extractSearchCandidates(step, needleLower, scope);
      if (!candidates.length) continue;
      const chosen = candidates[0];
      const built = buildSnippet(chosen.text, needleLower, 200);
      if (!built) continue;
      const createdAtMs = step.created_at ? Date.parse(step.created_at) : null;
      convMatches.push({
        conversationId: entry.id, fallbackTitle: fallbackTitle || '会话',
        turnSummary: currentTurnSummary || fallbackTitle || '会话',
        turnNumber: turnNumber || 1, stepIndexStart,
        stepIndex: Number.isInteger(step.step_index) ? step.step_index : stepIndexStart,
        kind: chosen.kind, snippet: built.snippet, highlight: built.highlight,
        matchIndex: built.matchIndex, matchLength: built.matchLength, copyText: chosen.copyText || '',
        timestampMs: Number.isFinite(createdAtMs) ? createdAtMs : Math.round(entry.mtimeMs),
      });
    }
    for (const item of convMatches.slice(-maxPerConversation).reverse()) {
      if (results.length >= maxResults) { truncated = true; break; }
      results.push(item);
    }
  }
  return { query: rawQuery, scope, results, scannedConversations, truncated };
}

function clearTelemetryCaches() {
  dbCache.clear();
  subagentSummaryCache.clear();
  sessionSummaryCache.clear();
  fileEventsCache.clear();
  fileEventsCacheDir = '';
  dashboardCache = null;
  dashboardResultCache.clear();
  trajectoryStatsCache.clear();
  metaIndexCache.clear();
  transcriptSummaryCache.clear();
  persistedMetaLoadedDir = '';
  persistedEventsLoadedDir = '';
}

module.exports = {
  decodeGeneration,
  decodeCheckpointTokens,
  readDatabase,
  contextSnapshot,
  modelContexts,
  requestEvents,
  getConversationTelemetry,
  getUsageDashboard,
  getPetUsageSummary,
  searchTranscripts,
  getTrajectoryCacheStats,
  shortModelName,
  modelIdentity,
  estimateCost,
  annotateCacheAnomalies,
  dateRange,
  isValidConversationId,
  resolveAppDataDir,
  readTrajectoryIndexEntry,
  clearTelemetryCaches,
  DEFAULT_RATES,
};
