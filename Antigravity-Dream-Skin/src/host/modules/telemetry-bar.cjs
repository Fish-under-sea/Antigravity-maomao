"use strict";

const vm = require("node:vm");
const { createVialEngineSource } = require("./vial-physics.cjs");

/**
 * Pure MIT clean-room Telemetry Bottom Toolbar, 512K Borosilicate Vial Popover,
 * and 53-Week Usage Dashboard Modal.
 * Single-source vial engine embedded at load time so installTelemetryBar.toString() stays 100% CDP-serializable.
 */
function installTelemetryBarTemplate(config) {
  const KEY = "__agyMaomaoTelemetryBar";
  const REV = 8;
  const HOST_ID = "agy-maomao-telemetry-host";
  const POPOVER_ID = "agy-maomao-telemetry-popover-host";
  const DASHBOARD_ID = "agy-maomao-dashboard-host";
  const STYLE_STORAGE_KEY = "maomao_vial_style_v1";
  const TAKEOVER_STORAGE_KEY = "maomao_telemetry_takeover_v1";

  function normalizeConfig(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const sub = src.telemetry && typeof src.telemetry === "object" ? src.telemetry : src;
    const rawBar = String(sub.barMode || "auto");
    const barMode = ["auto", "icons", "full", "off"].includes(rawBar) ? rawBar : "auto";
    return {
      owner: typeof src.owner === "string" && src.owner ? src.owner : "antigravity-star-suite",
      enabled: sub.enabled !== false && barMode !== "off",
      barMode,
      vialEnabled: sub.vialEnabled !== false,
      vialStyle: String(sub.vialStyle || "vial") === "bar" ? "bar" : "vial",
      quotaEnabled: sub.quotaEnabled !== false,
      themeStyle: (src.themeStyle || src.glass?.themeStyle) === "official" ? "official" : "star-neko",
      sidecarBaseUrl: typeof src.sidecarBaseUrl === "string" ? src.sidecarBaseUrl.replace(/\/+$/, "") : "",
      sidecarToken: typeof src.sidecarToken === "string" ? src.sidecarToken : "",
      conversationId: typeof src.conversationId === "string" ? src.conversationId : "",
      pollOpenMs: Math.max(500, Math.min(30000, Number(sub.pollOpenMs) || 2000)),
      pollClosedMs: Math.max(1000, Math.min(60000, Number(sub.pollClosedMs) || 5000)),
      takeoverExternal: Boolean(sub.takeoverExternal),
    };
  }

  let cfg = normalizeConfig(config);
  if (window[KEY]) {
    if (window[KEY].owner === cfg.owner && window[KEY].rev === REV && typeof window[KEY].update === "function") {
      window[KEY].update(config);
      return window[KEY].status();
    }
    try { window[KEY].destroy(); } catch {}
  }
  if (typeof document === "undefined" || !document.body) return { applied: false, reason: "no-dom" };

  /*__VIAL_ENGINE__*/

  let active = true;
  let hostEl = null, shadow = null, toolbarRoot = null;
  let popoverHost = null, popoverShadow = null;
  let dashboardHost = null, dashboardShadow = null;
  let popoverOpen = false, dashboardOpen = false, dashboardRange = "all";
  let dashboardData = null, telemetryData = null;
  let logModelFilter = "", logSortBy = "time", logSortDir = "desc", expandedCallKey = "";
  let compactMode = false, densityTier = "wide", yieldedExternal = false;
  let userTakeover = cfg.takeoverExternal, vialStyle = cfg.vialStyle;
  let highlightCategory = null, hoveredHeatmapDay = null;
  let pollTimer = 0, scanTimer = 0, vialRaf = 0, lastVialTs = 0;
  let vialCanvas = null, vialCtx = null, cachedCanvasRect = null, lastPokeTs = 0;
  let mutationObs = null, themeAttrObs = null, resizeObs = null;
  let popoverPos = null, popoverDragging = false, windowBlurred = false;
  let fetchInFlight = false, telemetryFetchSeq = 0, lastConversationId = null;
  let lastToolbarCssKey = "", lastPopoverCssKey = "", lastDashboardCssKey = "";
  let lastToolbarSig = "", lastPopoverSig = "", lastDashboardFrameSig = "", lastObservedSurface = "";
  let dashboardDataVersion = 0, dashboardAbortCtrl = null;
  const dashboardCache = new Map();
  const DASHBOARD_CACHE_TTL_MS = 30000;
  const globalListeners = [];
  const vialEngine = createVialEngine({ nodes: 24 });

  try {
    const savedStyle = window.localStorage?.getItem(STYLE_STORAGE_KEY);
    if (savedStyle === "vial" || savedStyle === "bar") vialStyle = savedStyle;
    if (window.localStorage?.getItem(TAKEOVER_STORAGE_KEY) === "1") userTakeover = true;
  } catch {}

  const addGlobalListener = (target, type, fn, opts) => {
    if (!target || typeof target.addEventListener !== "function") return;
    target.addEventListener(type, fn, opts);
    globalListeners.push([target, type, fn, opts]);
  };

  function detectHostDark() {
    try {
      const h = document.documentElement, b = document.body;
      const attr = h?.getAttribute?.("data-theme") || b?.getAttribute?.("data-theme");
      if (attr === "dark" || attr === "light") return attr === "dark";
      if (h?.classList?.contains?.("dark") || b?.classList?.contains?.("dark") || b?.classList?.contains?.("dark-theme")) return true;
      if (h?.classList?.contains?.("light") || b?.classList?.contains?.("light") || b?.classList?.contains?.("light-theme")) return false;
      return Boolean(typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)")?.matches);
    } catch { return true; }
  }
  function detectIsGlass() {
    try { return Boolean(document.documentElement?.classList?.contains?.("agy-dream-active-v2") || document.getElementById?.("agy-dream-wallpaper-v2")); } catch { return false; }
  }
  function detectSurfaceMode() {
    const d = detectHostDark(), g = detectIsGlass();
    return g ? (d ? "glass-dark" : "glass-light") : (d ? "dark" : "light");
  }

  const escHtml = (t) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const fmtTokens = (n) => {
    const v = Number(n);
    if (!Number.isFinite(v) || v <= 0) return "0";
    if (v >= 1e6) return (v / 1e6).toFixed(2) + "M";
    if (v >= 1e4) return (v / 1e3).toFixed(1) + "k";
    if (v >= 1e3) return (v / 1e3).toFixed(2) + "k";
    return String(Math.round(v));
  };
  const fmtBytes = (b) => {
    const v = Number(b);
    if (!Number.isFinite(v) || v <= 0) return "0 B";
    if (v >= 1073741824) return (v / 1073741824).toFixed(2) + " GB";
    if (v >= 1048576) return (v / 1048576).toFixed(1) + " MB";
    if (v >= 1024) return (v / 1024).toFixed(1) + " KB";
    return Math.round(v) + " B";
  };
  const fmtCost = (u) => { const c = Number(u); return !Number.isFinite(c) || c < 0 ? "$0.00" : c < 0.01 && c > 0 ? "<$0.01" : "$" + c.toFixed(2); };
  const fmtResetCountdown = (resetAt) => {
    if (!resetAt) return "";
    const ts = typeof resetAt === "number" ? resetAt : Date.parse(resetAt);
    if (!Number.isFinite(ts)) return "";
    const diffMs = ts - Date.now();
    if (diffMs <= 0) return "已重置";
    const mins = Math.round(diffMs / 60000);
    if (mins < 60) return mins + "m";
    const hrs = Math.floor(mins / 60), remM = mins % 60;
    if (hrs < 24) return hrs + "h" + (remM ? remM + "m" : "");
    const days = Math.floor(hrs / 24), remH = hrs % 24;
    return days + "d" + (remH ? remH + "h" : "");
  };
  const normalizeQuotaRemaining = (val) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return null;
    return Math.max(0, Math.min(100, n > 0 && n < 1 ? n * 100 : n));
  };
  const ringColorForPercent = (pct) => (pct >= 80 ? "#ef4444" : pct >= 60 ? "#f59e0b" : "#22c55e");
  const CAT_COLORS = ["#a855f7", "#8b5cf6", "#38bdf8", "#22d3ee", "#34d399", "#f472b6", "#fbbf24", "#fb923c", "#818cf8"];
  const categoryColor = (cat, idx) => (cat?.key === "free" ? "rgba(148, 163, 184, 0.22)" : CAT_COLORS[idx % CAT_COLORS.length]);
  const CAT_LABELS = {
    "System Prompt": "系统提示", Skills: "技能定义", Tools: "工具声明", MCP: "MCP 工具",
    "Chat Messages": "对话消息", Messages: "对话消息", Thinking: "思考过程",
    "Tool Outputs": "工具输出", Media: "图像媒体", Files: "引用文件", Other: "其他上下文", Free: "剩余空间",
  };
  const categoryDisplayLabel = (label) => CAT_LABELS[label] || label || "其他";

  function groupCategories(cats) {
    let system = 0, convo = 0, tools = 0;
    if (Array.isArray(cats)) {
      for (let i = 0; i < cats.length; i++) {
        const c = cats[i];
        if (!c || c.key === "free" || !(c.tokens > 0)) continue;
        const lbl = String(c.label || c.key || "").toLowerCase();
        if (/system|skill|rule|prompt/.test(lbl)) system += c.tokens;
        else if (/tool|mcp|function/.test(lbl)) tools += c.tokens;
        else convo += c.tokens;
      }
    }
    return { system, convo, tools };
  }

  function detectConversationId() {
    if (cfg.conversationId) return cfg.conversationId;
    try {
      const m = /\/c\/([a-zA-Z0-9_-]+)/.exec(String(window.location?.pathname || ""));
      if (m) return m[1];
      const view = document.querySelector?.('[data-testid="conversation-view"]');
      const viewId = view?.getAttribute?.("data-cascade-id") || view?.getAttribute?.("data-conversation-id") || "";
      if (viewId) return viewId;
      const scoped = hostEl?.closest?.("[data-cascade-id], [data-conversation-id]") || null;
      return scoped?.getAttribute?.("data-cascade-id") || scoped?.getAttribute?.("data-conversation-id") || "";
    } catch { return ""; }
  }

  function makeEmptyTelemetry(cid) {
    return {
      conversationId: cid || "", model: "", role: "", tps: null, latestTps: null, ttftSeconds: null,
      rounds: 0, totalTokens: 0, inputTokens: 0, cacheReadTokens: 0, outputTokens: 0, cacheHitPercent: null, costUsd: 0,
      context: { usedTokens: 0, maxTokens: 524288, usedPercent: 0, categories: [], compactions: 0, compactedPending: false },
      subagents: [], quota: telemetryData?.quota || null, cacheSizeBytes: Number(telemetryData?.cacheSizeBytes) || 0,
    };
  }

  function syncConversationContext(triggerFetch) {
    const cid = detectConversationId();
    if (lastConversationId === null) {
      lastConversationId = cid;
      if (!cid && !telemetryData) telemetryData = makeEmptyTelemetry("");
      return false;
    }
    if (cid === lastConversationId) return false;
    lastConversationId = cid;
    telemetryData = makeEmptyTelemetry(cid);
    lastToolbarSig = ""; lastPopoverSig = "";
    renderToolbar();
    if (popoverOpen) renderPopover();
    if (triggerFetch) void fetchTelemetry(true);
    return true;
  }

  function detectWorkingState() {
    try {
      const btn = document.querySelector?.('.surface-composer button[data-testid*="stop"], .surface-composer button[data-testid*="cancel"], .surface-composer button[aria-label*="Stop"], .surface-composer button[aria-label*="停止"]');
      return Boolean(btn && !btn.disabled);
    } catch { return false; }
  }

  function hasExternalPulseBar() {
    try {
      const el = document.querySelector?.("#ag-pulse-status-bar, .ag-pulse-status-bar, [data-ag-pulse]");
      if (!el || !el.isConnected) return false;
      if (typeof getComputedStyle === "function") {
        const cs = getComputedStyle(el);
        if (cs && (cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0")) return false;
      }
      const rect = el.getBoundingClientRect?.();
      return !(rect && (rect.width <= 4 || rect.height <= 4));
    } catch { return false; }
  }

  function findToolbarAnchor() {
    try {
      return document.querySelector?.(".agy-composer-footer") ||
        document.querySelector?.('[data-testid="input-box-bottom-toolbar"]') ||
        document.querySelector?.('[data-testid="model-selector-trigger"]')?.parentElement || null;
    } catch { return null; }
  }

  function findRightActionGroup(anchor) {
    if (!anchor?.children?.length) return null;
    const rightSel = '[data-testid="permissions-selector-trigger"], [data-testid="input-send-button"], [data-testid="input-cancel-button"], [data-testid*="send"], [data-testid*="stop"], [data-testid*="cancel"], button[aria-label*="Send"], button[aria-label*="Stop"], button[aria-label*="发送"]';
    const cands = [];
    for (let i = 0; i < anchor.children.length; i++) {
      const ch = anchor.children[i];
      if (!ch || ch === hostEl || ch.id === HOST_ID || ch.id === "ag-pulse-status-bar" || ch.hasAttribute?.("data-maomao-telemetry-bar") || ch.hasAttribute?.("data-ag-pulse")) continue;
      cands.push(ch);
    }
    if (!cands.length) return null;
    for (let i = 0; i < cands.length; i++) {
      if (!cands[i].querySelector?.('[data-testid="model-selector-trigger"]') && (cands[i].matches?.(rightSel) || cands[i].querySelector?.(rightSel))) return cands[i];
    }
    for (let i = cands.length - 1; i >= 1; i--) {
      if (!cands[i].querySelector?.('[data-testid="model-selector-trigger"]') && (cands[i].classList?.contains?.("shrink-0") || /\bshrink-0\b/.test(String(cands[i].className || "")))) return cands[i];
    }
    return cands.length >= 2 && !cands[cands.length - 1].querySelector?.('[data-testid="model-selector-trigger"]') ? cands[cands.length - 1] : null;
  }

  // ---- Unified Surface Token & Scrollbar Builders ----
  function surfaceTokens() {
    const dark = detectHostDark(), glass = detectIsGlass(), sn = cfg.themeStyle !== "official";
    const thumb = dark ? "rgba(196, 181, 253, 0.14)" : "rgba(109, 86, 178, 0.18)";
    const thumbH = dark ? "rgba(196, 181, 253, 0.38)" : "rgba(109, 86, 178, 0.40)";
    return {
      dark, glass, sn, thumb, thumbH,
      fg: dark ? "#f5f0ff" : "#1a162b",
      muted: dark ? "rgba(226, 214, 255, 0.72)" : "rgba(56, 46, 88, 0.76)",
      accent: sn ? (dark ? "#c084fc" : "#7c3aed") : (dark ? "#34d399" : "#059669"),
      border: dark ? (sn ? "rgba(196, 172, 255, 0.26)" : "rgba(255, 255, 255, 0.14)") : (sn ? "rgba(124, 58, 237, 0.22)" : "rgba(15, 23, 42, 0.14)"),
      bg: glass
        ? (dark ? (sn ? "rgba(21, 16, 36, 0.80)" : "rgba(15, 17, 24, 0.82)") : (sn ? "rgba(250, 247, 255, 0.80)" : "rgba(255, 255, 255, 0.84)"))
        : (dark ? (sn ? "rgba(20, 17, 30, 0.98)" : "rgba(18, 20, 28, 0.98)") : "rgba(255, 255, 255, 0.98)"),
      cardBg: glass
        ? (dark ? (sn ? "rgba(38, 30, 62, 0.50)" : "rgba(255, 255, 255, 0.06)") : (sn ? "rgba(237, 229, 254, 0.46)" : "rgba(255, 255, 255, 0.56)"))
        : (dark ? (sn ? "rgba(36, 30, 56, 0.72)" : "rgba(255, 255, 255, 0.045)") : (sn ? "rgba(243, 239, 253, 0.80)" : "rgba(241, 245, 249, 0.86)")),
      hoverBg: glass
        ? (dark ? (sn ? "rgba(167, 139, 250, 0.18)" : "rgba(255, 255, 255, 0.11)") : "rgba(255, 255, 255, 0.60)")
        : (dark ? (sn ? "rgba(167, 139, 250, 0.14)" : "rgba(255, 255, 255, 0.08)") : "rgba(15, 23, 42, 0.065)"),
      blur: glass ? "backdrop-filter: blur(12px) saturate(140%); -webkit-backdrop-filter: blur(12px) saturate(140%);" : "backdrop-filter: none; -webkit-backdrop-filter: none;",
    };
  }

  const baseOverlayCss = (t) => `:host{all:initial;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;}
*{box-sizing:border-box;scrollbar-width:thin;scrollbar-color:${t.thumb} transparent;}
::-webkit-scrollbar{width:5px;height:5px;}
::-webkit-scrollbar-button{display:none !important;width:0;height:0;}
::-webkit-scrollbar-track,::-webkit-scrollbar-track-piece,::-webkit-scrollbar-corner{background:transparent !important;}
::-webkit-scrollbar-thumb{background:${t.thumb};border-radius:9999px;border:0;}
::-webkit-scrollbar-thumb:hover{background:${t.thumbH};}`;

  function buildToolbarCss() {
    const t = surfaceTokens();
    return `:host{display:inline-flex;align-items:center;align-self:center;height:28px;flex-shrink:0;margin-inline:2px 4px;vertical-align:middle;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;}
.tb-wrap{display:inline-flex;align-items:center;height:28px;color:${t.fg};user-select:none;}
.tb-pill{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:26px;padding:0 9px;border:1px solid transparent;border-radius:9999px;background:transparent;box-shadow:none;color:${t.muted};font:inherit;font-size:11.5px;font-variant-numeric:tabular-nums;line-height:1;cursor:pointer;white-space:nowrap;transition:background-color 150ms ease,color 150ms ease,border-color 150ms ease,padding 160ms ease,gap 160ms ease;}
.tb-pill:hover,.tb-pill:focus-visible,.tb-pill[aria-expanded="true"],.tb-pill[data-active="1"]{background:${t.hoverBg};border-color:${t.border};box-shadow:${t.dark ? "0 2px 10px rgba(0,0,0,0.18),inset 0 1px 0 rgba(255,255,255,0.12)" : "0 2px 8px rgba(15,23,42,0.08),inset 0 1px 0 rgba(255,255,255,0.72)"};color:${t.fg};outline:none;}
.tb-seg{display:inline-flex;align-items:center;gap:5px;white-space:nowrap;}
.tb-sep{width:1px;height:12px;background:${t.border};flex-shrink:0;transition:width 160ms ease,opacity 140ms ease;}
.tb-label{display:inline-block;overflow:hidden;max-width:260px;opacity:1;transition:max-width 180ms ease,opacity 140ms ease,margin 180ms ease;}
.tb-wrap[data-compact="icons"] .tb-pill{padding:0 8px;gap:8px;}
.tb-wrap[data-compact="icons"] .tb-seg{gap:0;}
.tb-wrap[data-compact="icons"] .tb-sep{width:0;opacity:0;}
.tb-wrap[data-compact="icons"] .tb-label{max-width:0;opacity:0;margin:0;}
.tb-takeover{display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 7px;border-radius:9999px;border:1px solid ${t.border};background:${t.hoverBg};color:${t.fg};font:inherit;font-size:11px;cursor:pointer;}
svg{display:block;flex-shrink:0;}`;
  }

  function buildPopoverCss() {
    const t = surfaceTokens();
    const shadow = t.glass
      ? `0 22px 54px rgba(0,0,0,${t.dark ? "0.52" : "0.16"}),inset 0 1px 0 rgba(255,255,255,${t.dark ? "0.18" : "0.92"})`
      : `0 18px 44px rgba(0,0,0,${t.dark ? "0.48" : "0.14"}),inset 0 1px 0 rgba(255,255,255,${t.dark ? "0.08" : "0.95"})`;
    return `${baseOverlayCss(t)}
.pop{width:552px;max-width:calc(100vw - 24px);max-height:min(680px,calc(100vh - 36px));display:flex;flex-direction:column;border-radius:18px;background:${t.bg};border:1px solid ${t.border};color:${t.fg};${t.blur}contain:layout style;box-shadow:${shadow};overflow:hidden;font-size:12px;}
.pop-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 13px;border-bottom:1px solid ${t.border};cursor:grab;user-select:none;background:${t.dark ? "rgba(255,255,255,0.03)" : "rgba(139,92,246,0.05)"};}
.pop-head:active{cursor:grabbing;}
.pop-model{display:flex;align-items:center;gap:7px;min-width:0;font-weight:650;font-size:12.5px;}
.pop-model-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.pop-role{font-size:10px;padding:1px 6px;border-radius:9999px;background:${t.cardBg};border:1px solid ${t.border};color:${t.accent};flex-shrink:0;}
.pop-head-actions,.pop-foot-actions{display:flex;align-items:center;gap:5px;flex-shrink:0;}
.chip-btn{border:1px solid ${t.border};background:${t.cardBg};color:${t.fg};border-radius:8px;padding:3px 8px;font:inherit;font-size:11px;cursor:pointer;transition:background-color 120ms ease,border-color 120ms ease;}
.chip-btn:hover{border-color:${t.accent};}
.pop-body{display:grid;grid-template-columns:132px minmax(0,1fr);gap:10px;padding:10px 13px;overflow-y:auto;}
.vial-col{display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:8px 6px;border-radius:14px;background:${t.cardBg};border:1px solid ${t.border};}
.vial-canvas{width:112px;height:224px;display:block;cursor:pointer;}
.bar-fallback{width:44px;height:210px;border-radius:14px;background:${t.dark ? "rgba(0,0,0,0.34)" : "rgba(15,23,42,0.08)"};border:1px solid ${t.border};position:relative;overflow:hidden;margin:7px 0;}
.bar-fallback-fill{position:absolute;left:0;right:0;bottom:0;border-radius:12px;background:linear-gradient(180deg,#c084fc 0%,#7c3aed 100%);transition:height 280ms ease;}
.vial-readout{text-align:center;margin-top:6px;font-variant-numeric:tabular-nums;}
.vial-pct{font-size:16px;font-weight:700;line-height:1.15;}
.vial-tok{font-size:10.5px;color:${t.muted};margin-top:2px;}
.right-col{display:flex;flex-direction:column;gap:7px;min-width:0;}
.metrics-grid{display:grid;grid-template-columns:0.82fr 1.38fr 0.95fr 0.85fr;gap:5px;}
.metric-card{padding:6px 7px;border-radius:10px;background:${t.cardBg};border:1px solid ${t.border};font-variant-numeric:tabular-nums;min-width:0;}
.metric-k{font-size:10px;color:${t.muted};}
.metric-v{font-size:11.5px;font-weight:650;margin-top:2px;white-space:nowrap;letter-spacing:-0.01em;}
.metric-unit{font-size:9.5px;font-weight:500;opacity:0.78;margin-left:2px;}
.section{padding:8px 9px;border-radius:12px;background:${t.cardBg};border:1px solid ${t.border};}
.section-title{display:flex;align-items:center;justify-content:space-between;font-size:11px;font-weight:600;color:${t.muted};margin-bottom:6px;}
.seg-bar{display:flex;height:7px;gap:1px;border-radius:9999px;overflow:hidden;background:${t.dark ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.08)"};margin-bottom:7px;}
.seg-slice{height:100%;transition:opacity 120ms ease,filter 120ms ease;}
.seg-slice[data-hl="1"]{filter:brightness(1.35);}
.group-pills{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;font-size:10.5px;color:${t.muted};font-variant-numeric:tabular-nums;}
.cat-list{display:flex;flex-direction:column;gap:1px;}
.cat-row{display:flex;align-items:center;gap:7px;padding:2px 5px;border-radius:7px;font-size:11px;font-variant-numeric:tabular-nums;cursor:default;}
.cat-row:hover,.cat-row[data-hl="1"]{background:${t.dark ? "rgba(196,172,255,0.14)" : "rgba(139,92,246,0.10)"};}
.cat-dot{width:8px;height:8px;border-radius:2.5px;flex-shrink:0;}
.cat-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.cat-tok{color:${t.muted};}
.cat-pct{min-width:38px;text-align:right;font-weight:600;}
.compact-btn{width:100%;padding:7px 10px;border-radius:10px;border:1px solid rgba(244,63,94,0.55);background:linear-gradient(90deg,rgba(244,63,94,0.24),rgba(245,158,11,0.24));color:${t.dark ? "#ffe4e6" : "#9f1239"};font:inherit;font-weight:650;font-size:11.5px;cursor:pointer;}
.compact-btn:hover{filter:brightness(1.1);}
.quota-grid{display:flex;flex-direction:column;gap:6px;}
.quota-item{display:flex;flex-direction:column;gap:3px;}
.quota-name{font-size:11px;font-weight:600;display:flex;justify-content:space-between;}
.quota-bars{display:grid;grid-template-columns:1fr 1fr;gap:6px;}
.qbar-wrap{display:flex;flex-direction:column;gap:2px;font-size:10px;color:${t.muted};font-variant-numeric:tabular-nums;}
.qbar-track{height:5px;border-radius:9999px;background:${t.dark ? "rgba(255,255,255,0.10)" : "rgba(15,23,42,0.10)"};overflow:hidden;}
.qbar-fill{height:100%;border-radius:9999px;}
.pop-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 13px;border-top:1px solid ${t.border};font-size:11px;color:${t.muted};}`;
  }

  function buildDashboardCss() {
    const t = surfaceTokens();
    return `${baseOverlayCss(t)}
.backdrop{position:fixed;inset:0;background:${t.dark ? "rgba(8,6,16,0.56)" : "rgba(15,23,42,0.28)"};display:flex;align-items:center;justify-content:center;padding:20px;}
.modal{width:min(980px,92vw);max-height:88vh;display:flex;flex-direction:column;border-radius:20px;background:${t.bg};${t.blur}contain:layout style;border:1px solid ${t.border};color:${t.fg};box-shadow:0 28px 72px rgba(0,0,0,${t.dark ? "0.55" : "0.18"}),inset 0 1px 0 rgba(255,255,255,${t.dark ? "0.14" : "0.92"});overflow:hidden;font-size:12px;}
.m-head{display:flex;align-items:center;justify-content:space-between;padding:13px 16px;border-bottom:1px solid ${t.border};}
.m-title{font-size:14px;font-weight:700;}
.m-ranges,.log-controls{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}
.r-btn{border:1px solid ${t.border};background:${t.cardBg};color:${t.muted};border-radius:9999px;padding:4px 10px;font:inherit;font-size:11px;cursor:pointer;}
.r-btn[data-active="1"]{background:${t.sn ? "rgba(167,139,250,0.28)" : "rgba(16,185,129,0.24)"};color:${t.fg};border-color:${t.accent};}
.m-body{padding:14px 16px;overflow-y:auto;display:flex;flex-direction:column;gap:14px;}
.kpi-row{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;}
.kpi{padding:10px 12px;border-radius:12px;background:${t.cardBg};border:1px solid ${t.border};font-variant-numeric:tabular-nums;}
.kpi-l{font-size:11px;color:${t.muted};}
.kpi-v{font-size:18px;font-weight:700;margin-top:3px;}
.card{padding:12px;border-radius:14px;background:${t.cardBg};border:1px solid ${t.border};}
.card-h{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;font-weight:600;}
.heat-grid{display:grid;grid-template-columns:repeat(53,1fr);grid-template-rows:repeat(7,10px);grid-auto-flow:column;gap:2px;overflow-x:auto;}
.h-cell{width:100%;min-width:8px;height:10px;border-radius:2px;background:${t.dark ? "rgba(255,255,255,0.06)" : "rgba(109,86,178,0.10)"};}
.h-cell[data-lv="1"]{background:${t.sn ? (t.dark ? "rgba(167,139,250,0.32)" : "rgba(139,92,246,0.26)") : "rgba(52,211,153,0.30)"};}
.h-cell[data-lv="2"]{background:${t.sn ? (t.dark ? "rgba(167,139,250,0.58)" : "rgba(139,92,246,0.50)") : "rgba(16,185,129,0.55)"};}
.h-cell[data-lv="3"]{background:${t.sn ? (t.dark ? "rgba(192,132,252,0.82)" : "rgba(124,58,237,0.74)") : "rgba(16,185,129,0.80)"};}
.h-cell[data-lv="4"]{background:${t.sn ? (t.dark ? "#e879f9" : "#9333ea") : "#059669"};}
.model-row{display:grid;grid-template-columns:180px 1fr 78px 66px 66px;align-items:center;gap:8px;padding:5px 0;font-variant-numeric:tabular-nums;}
.m-bar-track{height:6px;border-radius:9999px;background:${t.dark ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.08)"};overflow:hidden;}
.m-bar-fill{height:100%;border-radius:9999px;background:linear-gradient(90deg,#8b5cf6,#e879f9);}
.log-select,.log-dir-btn{height:26px;padding:0 9px;border-radius:8px;border:1px solid ${t.border};background:${t.dark ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.05)"};color:${t.fg};font:inherit;font-size:11px;cursor:pointer;outline:none;}
.log-select option{background:${t.dark ? "#1b162d" : "#faf7ff"};color:${t.fg};}
.log-dir-btn:hover,.log-select:hover{border-color:${t.accent};}
.log-table-wrap{max-height:310px;overflow:auto;border-radius:10px;border:1px solid ${t.border};}
.log-table{width:100%;border-collapse:collapse;font-size:11.5px;font-variant-numeric:tabular-nums;}
.log-table th{position:sticky;top:0;z-index:1;text-align:left;padding:8px 9px;font-size:11px;font-weight:600;color:${t.muted};background:${t.dark ? "rgba(24,19,40,0.96)" : "rgba(246,242,254,0.96)"};border-bottom:1px solid ${t.border};white-space:nowrap;}
.log-row{cursor:pointer;border-bottom:1px solid ${t.dark ? "rgba(196,181,253,0.08)" : "rgba(124,58,237,0.08)"};transition:background-color 120ms ease;}
.log-row:hover{background:${t.dark ? "rgba(196,181,253,0.08)" : "rgba(124,58,237,0.07)"};}
.log-row td{padding:7px 9px;vertical-align:middle;white-space:nowrap;}
.log-chev{display:inline-block;width:12px;color:${t.muted};font-size:10px;}
.log-model-main{font-weight:600;color:${t.fg};}
.log-model-sub{font-size:10px;color:${t.muted};margin-top:1px;}
.tok-in{color:${t.fg};}
.tok-cache{color:${t.sn ? (t.dark ? "#c4b5fd" : "#6d28d9") : (t.dark ? "#38bdf8" : "#0284c7")};font-weight:600;}
.tok-out{color:${t.sn ? (t.dark ? "#f0abfc" : "#a21caf") : (t.dark ? "#34d399" : "#047857")};}
.tok-sep{opacity:0.42;margin:0 3px;}
.log-status-wrap{display:inline-flex;align-items:center;gap:6px;}
.log-pill{display:inline-flex;align-items:center;padding:1.5px 7px;border-radius:9999px;font-size:10.5px;font-weight:600;}
.log-pill-ok{background:rgba(16,185,129,0.16);color:${t.dark ? "#6ee7b7" : "#047857"};border:1px solid rgba(16,185,129,0.34);}
.log-pill-err{background:rgba(244,63,94,0.16);color:${t.dark ? "#fda4af" : "#be123c"};border:1px solid rgba(244,63,94,0.38);}
.log-detail-row td{padding:8px 14px 10px 28px;background:${t.dark ? "rgba(14,10,26,0.56)" : "rgba(124,58,237,0.04)"};border-bottom:1px solid ${t.border};white-space:normal;}
.log-detail-grid{display:flex;flex-wrap:wrap;gap:8px 18px;font-size:11px;color:${t.muted};}
.log-detail-grid strong{color:${t.fg};font-weight:600;}
.log-detail-err{margin-top:6px;padding:6px 9px;border-radius:7px;background:rgba(244,63,94,0.14);border:1px solid rgba(244,63,94,0.36);color:${t.dark ? "#fecdd3" : "#9f1239"};font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10.5px;word-break:break-word;}`;
  }

  // ---- SVG Icons ----
  const renderSpeedSvg = (tps) => {
    const val = Number.isFinite(tps) ? Math.max(0, Math.min(120, tps)) : 0;
    const deg = tps == null ? -75 : Math.round(-85 + (val / 120) * 170);
    return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 17.5a9 9 0 1 1 15 0" stroke-opacity="0.88"/><path d="M7.5 15.8a5.8 5.8 0 0 1 9 0" stroke-opacity="0.32" stroke-width="1.5"/><line x1="12" y1="14.5" x2="12" y2="7.5" style="transform-origin:12px 14.5px;transform:rotate(${deg}deg)"/><circle cx="12" cy="14.5" r="1.6" fill="currentColor" stroke="none"/></svg>`;
  };
  const DB_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v5.5c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8V5.5"/><path d="M4.5 11v6.5c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8V11"/></svg>`;
  const renderRingSvg = (percent) => {
    const pct = Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0;
    const r = 7.4, c = 2 * Math.PI * r;
    return `<svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="${r}" stroke="currentColor" stroke-opacity="0.22" stroke-width="2.2"/><circle cx="10" cy="10" r="${r}" stroke="${ringColorForPercent(pct)}" stroke-width="2.3" stroke-linecap="round" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - pct / 100)).toFixed(2)}" transform="rotate(-90 10 10)"/></svg>`;
  };

  // ---- Toolbar ----
  function renderToolbar() {
    if (!toolbarRoot) return;
    const t = telemetryData || {}, ctx = t.context || {};
    const liveTps = Number.isFinite(t.latestTps) ? t.latestTps : Number.isFinite(t.tps) ? t.tps : null;
    const totalTok = Number.isFinite(t.totalTokens) ? t.totalTokens : ctx.usedTokens || 0;
    const cachePct = Number.isFinite(t.cacheHitPercent) ? Math.round(t.cacheHitPercent) : null;
    const usedPct = Number.isFinite(ctx.usedPercent) ? ctx.usedPercent : 0;
    const pctPrefix = ctx.compactedPending ? "≈" : "";
    const surfaceMode = detectSurfaceMode();
    lastObservedSurface = surfaceMode;

    const tbCssKey = `${surfaceMode}:${cfg.themeStyle}`;
    const styleEl = toolbarRoot.querySelector?.("style");
    if (styleEl && (tbCssKey !== lastToolbarCssKey || !styleEl.textContent)) {
      lastToolbarCssKey = tbCssKey;
      styleEl.textContent = buildToolbarCss();
    }
    const body = toolbarRoot.querySelector?.('[data-role="tb-container"]');
    if (!body) return;

    const effDensity = cfg.barMode === "icons" ? "icons" : cfg.barMode === "full" ? "wide" : densityTier;
    const tbSig = `${surfaceMode}|${yieldedExternal ? 1 : 0}|${effDensity}|${popoverOpen ? 1 : 0}|${liveTps != null ? liveTps.toFixed(1) : ""}|${Math.round(totalTok)}|${cachePct ?? ""}|${Math.round(usedPct)}|${pctPrefix}`;
    if (tbSig === lastToolbarSig && body.children?.length > 0) return;
    lastToolbarSig = tbSig;

    if (yieldedExternal) {
      body.innerHTML = `<button type="button" class="tb-takeover" data-role="takeover" title="检测到外部 AG Pulse，点击一键接管为猫猫光学遥测"><span>✦ 接管遥测</span></button>`;
      return;
    }

    const speedLabel = liveTps != null ? liveTps.toFixed(1) + " tok/s" : "-- tok/s";
    const tokWide = fmtTokens(totalTok) + (cachePct != null ? " · 缓存命中 " + cachePct + "%" : " tok");
    const tokLabel = effDensity === "medium" ? (cachePct != null ? "缓存命中 " + cachePct + "%" : fmtTokens(totalTok) + " tok") : tokWide;
    const ctxPctText = pctPrefix + Math.round(usedPct) + "%";
    const ctxLabel = effDensity === "wide" ? "上下文 " + ctxPctText : ctxPctText;
    const title = `点击查看 512K 上下文试管与配额详情 · 速度 ${speedLabel} · ${tokWide} · 上下文 ${ctxPctText}`;

    body.innerHTML = `<div class="tb-wrap" data-testid="maomao-telemetry-bar" data-surface="${surfaceMode}" data-compact="${effDensity === "icons" ? "icons" : "full"}" data-density="${effDensity}"><button type="button" class="tb-pill" data-role="telemetry-pill" data-testid="maomao-telemetry-pill" aria-expanded="${popoverOpen ? "true" : "false"}" data-active="${popoverOpen ? "1" : "0"}" title="${escHtml(title)}"><span class="tb-seg" data-role="speed">${renderSpeedSvg(liveTps)}<span class="tb-label">${escHtml(speedLabel)}</span></span><span class="tb-sep" aria-hidden="true"></span><span class="tb-seg" data-role="tokens">${DB_SVG}<span class="tb-label">${escHtml(tokLabel)}</span></span><span class="tb-sep" aria-hidden="true"></span><span class="tb-seg" data-role="context" style="color:${ringColorForPercent(usedPct)}">${renderRingSvg(usedPct)}<span class="tb-label">${escHtml(ctxLabel)}</span></span></button></div>`;
  }

  // ---- Vial Canvas rAF Loop (Strict 0fps Hibernation, rAF-gated) ----
  function stopVialLoop() {
    if (vialRaf) { try { cancelAnimationFrame(vialRaf); } catch {} vialRaf = 0; }
    lastVialTs = 0;
  }

  function renderVialFrameOnce() {
    if (!vialCanvas || !vialCtx) return;
    const dpr = Math.min(2, Math.max(1, Number(window.devicePixelRatio) || 1));
    const pxW = Math.round(112 * dpr), pxH = Math.round(224 * dpr);
    if (vialCanvas.width !== pxW || vialCanvas.height !== pxH) { vialCanvas.width = pxW; vialCanvas.height = pxH; }
    vialCtx.save?.();
    vialCtx.setTransform?.(dpr, 0, 0, dpr, 0, 0);
    vialEngine.render(vialCtx, 112, 224, { dark: detectHostDark(), themeStyle: cfg.themeStyle });
    vialCtx.restore?.();
  }

  function tickVial(now) {
    vialRaf = 0;
    if (!active || !popoverOpen || document.hidden || vialStyle !== "vial" || !cfg.vialEnabled) { lastVialTs = 0; return; }
    const ts = typeof now === "number" ? now : Date.now();
    const dt = lastVialTs ? Math.min(0.032, Math.max(0.001, (ts - lastVialTs) / 1000)) : 0.016;
    lastVialTs = ts;
    const res = vialEngine.step(dt);
    renderVialFrameOnce();
    if (!res.sleeping && typeof requestAnimationFrame === "function") vialRaf = requestAnimationFrame(tickVial);
    else lastVialTs = 0;
  }

  function wakeVialLoop() {
    if (!active || !popoverOpen || document.hidden || vialStyle !== "vial" || !cfg.vialEnabled) return;
    vialEngine.wake();
    if (typeof requestAnimationFrame === "function") {
      if (!vialRaf) { lastVialTs = 0; vialRaf = requestAnimationFrame(tickVial); }
    } else {
      renderVialFrameOnce();
    }
  }

  function fillCompactCommand() {
    const cmd = "/compact";
    try {
      const ed = document.querySelector?.('.surface-composer [data-lexical-editor="true"], .surface-composer [contenteditable="true"], .surface-composer textarea');
      if (ed) {
        ed.focus?.();
        if (ed.tagName === "TEXTAREA" || ed.tagName === "INPUT") {
          ed.value = cmd; ed.dispatchEvent?.(new Event("input", { bubbles: true }));
        } else {
          let ok = false;
          try { if (typeof document.execCommand === "function") ok = document.execCommand("insertText", false, cmd); } catch {}
          if (!ok) { ed.textContent = cmd; ed.dispatchEvent?.(new Event("input", { bubbles: true })); }
        }
        closePopover();
        return true;
      }
      navigator.clipboard?.writeText?.(cmd);
    } catch {}
    closePopover();
    return false;
  }

  // ---- Popover (Incremental update preserves live <canvas> across polls!) ----
  function positionPopover() {
    if (!popoverHost) return;
    const vw = Number(window.innerWidth) || 1280, vh = Number(window.innerHeight) || 720;
    if (popoverPos) {
      popoverHost.style.left = Math.max(12, Math.min(Math.max(12, vw - 564), popoverPos.left)) + "px";
      popoverHost.style.top = Math.max(12, Math.min(Math.max(12, vh - 420), popoverPos.top)) + "px";
      popoverHost.style.bottom = "auto";
      return;
    }
    const r = hostEl?.getBoundingClientRect?.();
    const popW = Math.min(552, vw - 24);
    popoverHost.style.left = Math.round(r ? Math.max(12, Math.min(vw - popW - 12, r.right - popW)) : Math.max(12, vw - popW - 24)) + "px";
    popoverHost.style.top = "auto";
    popoverHost.style.bottom = Math.round(r ? Math.max(16, vh - r.top + 10) : 72) + "px";
  }

  function renderPopover() {
    if (!popoverOpen || !popoverShadow) return;
    const t = telemetryData || {}, ctx = t.context || {};
    const maxTok = Number(ctx.maxTokens) > 0 ? Number(ctx.maxTokens) : 524288;
    const usedTok = Number(ctx.usedTokens) >= 0 ? Number(ctx.usedTokens) : 0;
    const usedPct = Number.isFinite(ctx.usedPercent) ? ctx.usedPercent : maxTok > 0 ? (usedTok / maxTok) * 100 : 0;
    const modelName = String(t.model || "Waiting for session...");
    const roleName = t.role ? String(t.role) : ctx.hasOrchestrator ? "Orchestrator" : "";
    const ttftText = Number.isFinite(t.ttftSeconds) ? t.ttftSeconds.toFixed(2) + "s" : "--";
    const tpsText = Number.isFinite(t.tps) ? t.tps.toFixed(1) + " tok/s" : "--";
    const cachePctText = Number.isFinite(t.cacheHitPercent) ? t.cacheHitPercent.toFixed(1) + "%" : "--";
    const costText = fmtCost(t.costUsd);
    const cats = Array.isArray(ctx.categories) ? ctx.categories : [];
    const grouped = groupCategories(cats);
    const quotaGroups = Array.isArray(t.quota?.groups) ? t.quota.groups : [];
    const subagents = Array.isArray(t.subagents) ? t.subagents : [];
    const subTotalTok = subagents.reduce((s, item) => s + (Number(item?.totalTokens || item?.usedTokens) || 0), 0);
    const subTotalCost = subagents.reduce((s, item) => s + (Number(item?.costUsd) || 0), 0);
    const cacheBytes = Number(t.cacheSizeBytes) || 0;
    const useVial = cfg.vialEnabled && vialStyle === "vial";

    vialEngine.setTargetLevel(usedPct / 100, { maxTokens: maxTok, usedTokens: usedTok, categories: cats });
    if (popoverDragging) return;

    const surfaceMode = detectSurfaceMode();
    const popCssKey = `${surfaceMode}:${cfg.themeStyle}`;
    const styleEl = popoverShadow.querySelector?.("style");
    if (styleEl && (popCssKey !== lastPopoverCssKey || !styleEl.textContent)) {
      lastPopoverCssKey = popCssKey;
      styleEl.textContent = buildPopoverCss();
    }
    const wrap = popoverShadow.querySelector?.('[data-role="pop-mount"]');
    if (!wrap) return;

    const catSig = cats.map((c) => `${c?.key || ""}:${c?.tokens || 0}:${c?.percent || 0}`).join(",");
    const quotaSig = cfg.quotaEnabled ? quotaGroups.map((g) => `${g?.id || g?.name || ""}:${g?.windows?.["5h"]?.remaining ?? ""}:${g?.windows?.weekly?.remaining ?? ""}`).join(",") : "";
    const popSig = [surfaceMode, useVial ? "vial" : "bar", modelName, roleName, ttftText, tpsText, cachePctText, costText, usedTok, maxTok, usedPct.toFixed(1), ctx.compactions || 0, ctx.compactedPending ? 1 : 0, t.rounds || 0, cacheBytes, catSig, quotaSig, subagents.length, subTotalTok, subTotalCost].join("|");
    if (popSig === lastPopoverSig && wrap.children?.length > 0) {
      if (useVial && vialCanvas && !vialEngine.isSleeping()) wakeVialLoop();
      return;
    }
    lastPopoverSig = popSig;

    const segHtml = cats.filter((c) => c && c.key !== "free" && (c.percent || 0) > 0).map((c, idx) =>
      `<span class="seg-slice" data-cat="${escHtml(c.key || idx)}" data-hl="${highlightCategory === c.key ? "1" : "0"}" style="width:${Math.max(0.6, Number(c.percent) || 0).toFixed(2)}%;background:${categoryColor(c, idx)}"></span>`
    ).join("");
    const catRowsHtml = cats.slice(0, 10).map((c, idx) => {
      const k = String(c.key || idx);
      return `<div class="cat-row" data-cat-row="${escHtml(k)}" data-hl="${highlightCategory === k ? "1" : "0"}"><span class="cat-dot" style="background:${categoryColor(c, idx)}"></span><span class="cat-name">${escHtml(categoryDisplayLabel(c.label))}</span><span class="cat-tok">${escHtml(fmtTokens(c.tokens))}</span><span class="cat-pct">${escHtml(c.percent != null ? Number(c.percent).toFixed(1) + "%" : "-")}</span></div>`;
    }).join("");
    const compactHtml = usedPct >= 80 ? `<button type="button" class="compact-btn" data-role="compact-btn" data-testid="maomao-compact-btn">⚡ 上下文已达 ${Math.round(usedPct)}%，一键填入 /compact</button>` : "";
    const quotaHtml = cfg.quotaEnabled && quotaGroups.length
      ? `<div class="section" data-testid="maomao-quota-section"><div class="section-title"><span>模型配额池 (5h / 周)</span></div><div class="quota-grid">` + quotaGroups.map((g) => {
          const r5 = g.windows?.["5h"] ? normalizeQuotaRemaining(g.windows["5h"].remaining) : null;
          const rw = g.windows?.weekly ? normalizeQuotaRemaining(g.windows.weekly.remaining) : null;
          const col = (r) => (r == null ? "#94a3b8" : r < 20 ? "#ef4444" : r < 50 ? "#f59e0b" : "#10b981");
          const rst5 = fmtResetCountdown(g.windows?.["5h"]?.resetAt), rstw = fmtResetCountdown(g.windows?.weekly?.resetAt);
          return `<div class="quota-item"><div class="quota-name"><span>${escHtml(g.name || g.id)}</span></div><div class="quota-bars"><div class="qbar-wrap"><div>5h: ${r5 == null ? "--" : Math.round(r5) + "%"}${rst5 ? " · " + escHtml(rst5) : ""}</div><div class="qbar-track"><div class="qbar-fill" style="width:${r5 ?? 0}%;background:${col(r5)}"></div></div></div><div class="qbar-wrap"><div>周: ${rw == null ? "--" : Math.round(rw) + "%"}${rstw ? " · " + escHtml(rstw) : ""}</div><div class="qbar-track"><div class="qbar-fill" style="width:${rw ?? 0}%;background:${col(rw)}"></div></div></div></div></div>`;
        }).join("") + `</div></div>` : "";
    const subHtml = subagents.length > 0 ? `<div class="section" data-testid="maomao-subagents-section"><div class="section-title"><span>子智能体消耗 (${subagents.length})</span><span>${escHtml(fmtTokens(subTotalTok))} · ${escHtml(fmtCost(subTotalCost))}</span></div></div>` : "";
    const rightHtml = `<div class="metrics-grid"><div class="metric-card"><div class="metric-k">TTFT</div><div class="metric-v">${escHtml(ttftText)}</div></div><div class="metric-card"><div class="metric-k">输出速度</div><div class="metric-v" data-testid="maomao-metric-tps">${Number.isFinite(t.tps) ? escHtml(t.tps.toFixed(1)) + '<span class="metric-unit">tok/s</span>' : "--"}</div></div><div class="metric-card"><div class="metric-k">缓存命中</div><div class="metric-v">${escHtml(cachePctText)}</div></div><div class="metric-card"><div class="metric-k">参考费用</div><div class="metric-v">${escHtml(costText)}</div></div></div>${compactHtml}<div class="section"><div class="section-title"><span>上下文拆解</span><span>${ctx.compactions > 0 ? "已压缩 " + ctx.compactions + " 次" : (t.rounds || 0) + " 轮"}</span></div><div class="seg-bar">${segHtml}</div><div class="group-pills"><span>系统 ${escHtml(fmtTokens(grouped.system))}</span><span>·</span><span>对话 ${escHtml(fmtTokens(grouped.convo))}</span><span>·</span><span>工具 ${escHtml(fmtTokens(grouped.tools))}</span></div><div class="cat-list">${catRowsHtml || '<div style="opacity:.6">等待会话数据…</div>'}</div></div>${quotaHtml}${subHtml}`;

    const modeStr = useVial ? "vial" : "bar";
    let popEl = wrap.querySelector?.('[data-testid="maomao-vial-popover"]');
    if (!popEl) {
      wrap.innerHTML = `<div class="pop" data-maomao-telemetry-popover="1" data-surface="${surfaceMode}" data-testid="maomao-vial-popover"><div class="pop-head" data-role="drag-handle"><div class="pop-model"><span class="pop-model-name" data-role="pop-model-name"></span><span class="pop-role" data-role="pop-role" style="display:none"></span></div><div class="pop-head-actions"><button type="button" class="chip-btn" data-role="toggle-style" data-testid="maomao-vial-style-toggle"></button><button type="button" class="chip-btn" data-role="refresh">刷新</button><button type="button" class="chip-btn" data-role="close">✕</button></div></div><div class="pop-body"><div class="vial-col" data-role="vial-col" data-vial-mode=""><div data-role="vial-slot"></div><div class="vial-readout"><div class="vial-pct" data-role="vial-pct"></div><div class="vial-tok" data-role="vial-tok"></div></div></div><div class="right-col" data-role="pop-right"></div></div><div class="pop-foot"><span data-role="pop-cache"></span><div class="pop-foot-actions"><button type="button" class="chip-btn" data-role="open-dashboard" data-testid="maomao-open-dashboard">用量看板</button></div></div></div>`;
      popEl = wrap.querySelector?.('[data-testid="maomao-vial-popover"]');
    }
    popEl.setAttribute("data-surface", surfaceMode);
    const nameEl = popEl.querySelector?.('[data-role="pop-model-name"]');
    if (nameEl) { nameEl.textContent = modelName; nameEl.setAttribute("title", modelName); }
    const roleEl = popEl.querySelector?.('[data-role="pop-role"]');
    if (roleEl) { roleEl.textContent = roleName; roleEl.style.display = roleName ? "" : "none"; }
    const toggleBtn = popEl.querySelector?.('[data-role="toggle-style"]');
    if (toggleBtn) toggleBtn.textContent = useVial ? "极简长条" : "实体试管";

    const vialCol = popEl.querySelector?.('[data-role="vial-col"]');
    const vialSlot = popEl.querySelector?.('[data-role="vial-slot"]');
    if (vialCol && vialSlot && vialCol.getAttribute("data-vial-mode") !== modeStr) {
      vialCol.setAttribute("data-vial-mode", modeStr);
      vialSlot.innerHTML = useVial
        ? `<canvas class="vial-canvas" data-role="vial-canvas" width="112" height="224" title="点击轻戳液面 / 拖拽标题栏晃动"></canvas>`
        : `<div class="bar-fallback" data-testid="maomao-minimal-bar"><div class="bar-fallback-fill" data-role="bar-fill" style="height:${Math.min(100, Math.max(0, usedPct)).toFixed(1)}%"></div></div>`;
      vialCanvas = vialSlot.querySelector?.('[data-role="vial-canvas"]') || null;
      vialCtx = vialCanvas && typeof vialCanvas.getContext === "function" ? vialCanvas.getContext("2d") : null;
      cachedCanvasRect = null;
    } else if (!useVial) {
      const fillEl = vialSlot?.querySelector?.('[data-role="bar-fill"]');
      if (fillEl) fillEl.style.height = Math.min(100, Math.max(0, usedPct)).toFixed(1) + "%";
    }

    const pctEl = popEl.querySelector?.('[data-role="vial-pct"]');
    if (pctEl) { pctEl.textContent = `${ctx.compactedPending ? "≈" : ""}${usedPct.toFixed(1)}%`; pctEl.style.color = ringColorForPercent(usedPct); }
    const tokEl = popEl.querySelector?.('[data-role="vial-tok"]');
    if (tokEl) tokEl.textContent = `${fmtTokens(usedTok)} / ${fmtTokens(maxTok)}`;
    const rightCol = popEl.querySelector?.('[data-role="pop-right"]');
    if (rightCol) rightCol.innerHTML = rightHtml;
    const cacheEl = popEl.querySelector?.('[data-role="pop-cache"]');
    if (cacheEl) cacheEl.textContent = `本地轨迹缓存: ${fmtBytes(cacheBytes)}`;

    if (useVial && vialCanvas) { renderVialFrameOnce(); wakeVialLoop(); }
    else stopVialLoop();
  }

  function ensurePopoverHost() {
    if (popoverHost?.isConnected) return;
    popoverHost = document.createElement("div");
    popoverHost.id = POPOVER_ID;
    popoverHost.style.position = "fixed";
    popoverHost.style.zIndex = "2147482000";
    popoverHost.style.pointerEvents = "auto";
    document.body.append(popoverHost);

    popoverShadow = typeof popoverHost.attachShadow === "function" ? popoverHost.attachShadow({ mode: "open" }) : popoverHost;
    lastPopoverCssKey = ""; lastPopoverSig = "";
    const style = document.createElement("style");
    const mount = document.createElement("div");
    mount.setAttribute("data-role", "pop-mount");
    popoverShadow.append(style, mount);

    let startX = 0, startY = 0, baseLeft = 0, baseTop = 0, prevX = 0, prevY = 0, prevVx = 0, prevVy = 0, prevTs = 0;

    mount.addEventListener("pointerdown", (e) => {
      const target = e?.target;
      if (target?.closest?.("button")) return;
      if (target?.closest?.('[data-role="drag-handle"]')) {
        popoverDragging = true;
        const rect = popoverHost.getBoundingClientRect?.() || { left: 100, top: 100 };
        baseLeft = rect.left; baseTop = rect.top;
        startX = prevX = e.clientX || 0; startY = prevY = e.clientY || 0;
        prevVx = prevVy = 0; prevTs = Date.now();
        e.preventDefault?.();
        return;
      }
      const canvasEl = target?.closest?.('[data-role="vial-canvas"]');
      if (canvasEl) {
        const rect = canvasEl.getBoundingClientRect?.();
        cachedCanvasRect = rect || null;
        const xNorm = rect && rect.width > 0 ? ((e.clientX || 0) - rect.left) / rect.width : 0.5;
        vialEngine.poke(xNorm, 0.72);
        vialEngine.spawnDroplet(xNorm);
        wakeVialLoop();
      }
    });

    mount.addEventListener("pointermove", (e) => {
      if (popoverDragging) return;
      const canvasEl = e?.target?.closest?.('[data-role="vial-canvas"]');
      if (!canvasEl) return;
      const now = Date.now();
      if (now - lastPokeTs < 32) return;
      lastPokeTs = now;
      const rect = cachedCanvasRect || canvasEl.getBoundingClientRect?.();
      cachedCanvasRect = rect || null;
      const xNorm = rect && rect.width > 0 ? ((e.clientX || 0) - rect.left) / rect.width : 0.5;
      vialEngine.poke(xNorm, 0.12);
      wakeVialLoop();
    });

    addGlobalListener(window, "pointermove", (e) => {
      if (!popoverDragging || !popoverOpen) return;
      const now = Date.now(), dt = Math.max(8, now - prevTs) / 1000;
      const cx = e.clientX || 0, cy = e.clientY || 0;
      const vx = (cx - prevX) / dt, vy = (cy - prevY) / dt;
      vialEngine.applyDragAccel((vx - prevVx) * 0.014, (vy - prevVy) * 0.014);
      prevX = cx; prevY = cy; prevVx = vx; prevVy = vy; prevTs = now;
      popoverPos = { left: baseLeft + (cx - startX), top: baseTop + (cy - startY) };
      positionPopover();
      cachedCanvasRect = null;
      wakeVialLoop();
    });
    addGlobalListener(window, "pointerup", () => { popoverDragging = false; });

    mount.addEventListener("pointerover", (e) => {
      const row = e?.target?.closest?.("[data-cat-row]");
      if (!row) return;
      const k = row.getAttribute("data-cat-row");
      if (k !== highlightCategory) {
        highlightCategory = k;
        vialEngine.setHighlightCategory(k);
        wakeVialLoop();
        const slices = mount.querySelectorAll?.("[data-cat]") || [];
        for (let i = 0; i < slices.length; i++) slices[i].setAttribute("data-hl", slices[i].getAttribute("data-cat") === k ? "1" : "0");
      }
    });
    mount.addEventListener("pointerout", (e) => {
      if (highlightCategory && !e?.relatedTarget?.closest?.("[data-cat-row]")) {
        highlightCategory = null;
        vialEngine.setHighlightCategory(null);
        wakeVialLoop();
        const slices = mount.querySelectorAll?.("[data-cat]") || [];
        for (let i = 0; i < slices.length; i++) slices[i].setAttribute("data-hl", "0");
      }
    });
    mount.addEventListener("click", (e) => {
      const btn = e?.target?.closest?.("button[data-role]");
      if (!btn) return;
      const role = btn.getAttribute("data-role");
      if (role === "close") closePopover();
      else if (role === "refresh") void fetchTelemetry();
      else if (role === "compact-btn") fillCompactCommand();
      else if (role === "open-dashboard") openDashboard();
      else if (role === "toggle-style") {
        vialStyle = vialStyle === "vial" ? "bar" : "vial";
        try { window.localStorage?.setItem(STYLE_STORAGE_KEY, vialStyle); } catch {}
        renderPopover();
      }
    });
  }

  function openPopover() {
    if (!active) return;
    popoverOpen = true;
    ensurePopoverHost();
    popoverHost.style.display = "block";
    positionPopover();
    renderToolbar();
    renderPopover();
    reschedulePolling();
    void fetchTelemetry();
  }
  function closePopover() {
    popoverOpen = false;
    stopVialLoop();
    if (popoverHost) popoverHost.style.display = "none";
    renderToolbar();
    reschedulePolling();
  }

  // ---- 53-Week Usage Dashboard ----
  function build53WeekCells(daysList) {
    const map = new Map();
    let maxVal = 1;
    for (let i = 0; i < daysList.length; i++) {
      const d = daysList[i];
      if (!d?.date) continue;
      const score = Number(d.tokens) || Number(d.requests) || 0;
      map.set(String(d.date), d);
      if (score > maxVal) maxVal = score;
    }
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const cells = [];
    for (let offset = 53 * 7 - 1; offset >= 0; offset--) {
      const dt = new Date(today.getTime() - offset * 86400000);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
      const rec = map.get(key);
      const score = rec ? Number(rec.tokens) || Number(rec.requests) || 0 : 0;
      const r = score > 0 ? score / maxVal : 0;
      cells.push({ date: key, requests: Number(rec?.requests) || 0, tokens: Number(rec?.tokens) || 0, lv: r > 0.72 ? 4 : r > 0.42 ? 3 : r > 0.16 ? 2 : r > 0 ? 1 : 0 });
    }
    return cells;
  }

  function syncRangeButtonHighlight() {
    const btns = dashboardShadow?.querySelector?.('[data-role="dash-mount"]')?.querySelectorAll?.("[data-range]") || [];
    for (let i = 0; i < btns.length; i++) btns[i].setAttribute("data-active", btns[i].getAttribute("data-range") === dashboardRange ? "1" : "0");
  }

  async function fetchDashboard(range) {
    const targetRange = range || dashboardRange || "all";
    dashboardRange = targetRange;
    syncRangeButtonHighlight();
    const cached = dashboardCache.get(targetRange);
    if (cached && Date.now() - cached.at < DASHBOARD_CACHE_TTL_MS) {
      dashboardData = cached.data; dashboardDataVersion++;
      if (dashboardOpen) renderDashboard();
      return;
    }
    if (!cfg.sidecarBaseUrl || typeof fetch !== "function") { if (dashboardOpen) renderDashboard(); return; }
    if (dashboardAbortCtrl) { try { dashboardAbortCtrl.abort(); } catch {} dashboardAbortCtrl = null; }
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    dashboardAbortCtrl = ctrl;
    try {
      const url = `${cfg.sidecarBaseUrl}/api/maomao/usage?range=${encodeURIComponent(targetRange)}&token=${encodeURIComponent(cfg.sidecarToken)}`;
      const res = await (ctrl ? fetch(url, { signal: ctrl.signal }) : fetch(url));
      if (ctrl?.signal.aborted || targetRange !== dashboardRange || !res?.ok) return;
      const json = await res.json();
      if (ctrl?.signal.aborted || targetRange !== dashboardRange) return;
      dashboardData = json; dashboardDataVersion++;
      dashboardCache.set(targetRange, { data: json, at: Date.now() });
    } catch {} finally { if (dashboardAbortCtrl === ctrl) dashboardAbortCtrl = null; }
    if (dashboardOpen && targetRange === dashboardRange) renderDashboard();
  }

  const fmtCallTime = (ts) => {
    const n = Number(ts);
    if (!Number.isFinite(n) || n <= 0) return "--";
    const d = new Date(n), p = (x) => String(x).padStart(2, "0");
    return `${p(d.getMonth() + 1)}月${p(d.getDate())}日 ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  };
  const fmtSec = (ms) => { const n = Number(ms); if (!Number.isFinite(n) || n <= 0) return "--"; const s = n / 1000; return (s >= 10 ? s.toFixed(1) : s.toFixed(2)) + " s"; };
  const fmtCompactTokUpper = (n) => {
    const v = Number(n);
    if (!Number.isFinite(v) || v <= 0) return "0";
    if (v >= 1e6) return (v / 1e6).toFixed(2) + "M";
    if (v >= 1e5) return Math.round(v / 1e3) + "K";
    if (v >= 1e4) return (v / 1e3).toFixed(1) + "K";
    if (v >= 1e3) return (v / 1e3).toFixed(2) + "K";
    return String(Math.round(v));
  };

  function buildFilteredCallRowsHtml() {
    const rawCalls = Array.isArray(dashboardData?.recentCalls) ? dashboardData.recentCalls : [];
    const modelSet = new Set();
    for (let i = 0; i < rawCalls.length; i++) if (rawCalls[i]?.model) modelSet.add(String(rawCalls[i].model));
    const callModels = [...modelSet].sort();
    if (logModelFilter && !modelSet.has(logModelFilter)) logModelFilter = "";

    const sortKey = { tps: "tps", ttft: "ttftMs", cache: "cacheHitRate", duration: "durationMs" }[logSortBy] || "timestampMs";
    const defVal = sortKey === "timestampMs" ? 0 : -1;
    const filtered = rawCalls
      .map((c, idx) => ({ c, key: String(c?.requestId || (c?.timestampMs || 0) + "-" + idx) }))
      .filter(({ c }) => !logModelFilter || String(c?.model || "") === logModelFilter)
      .sort((a, b) => {
        const av = Number.isFinite(Number(a.c?.[sortKey])) ? Number(a.c[sortKey]) : defVal;
        const bv = Number.isFinite(Number(b.c?.[sortKey])) ? Number(b.c[sortKey]) : defVal;
        return logSortDir === "asc" ? av - bv : bv - av;
      });

    const rowsHtml = filtered.length ? filtered.map(({ c, key }) => {
      const exp = expandedCallKey === key;
      const tpsVal = Number(c?.tps), cacheVal = Number(c?.cacheHitRate);
      const pill = c?.status !== "error" && !c?.error ? `<span class="log-pill log-pill-ok">已完成</span>` : `<span class="log-pill log-pill-err">异常</span>`;
      const detail = exp ? `<tr class="log-detail-row" data-testid="maomao-call-detail"><td colspan="7"><div class="log-detail-grid"><span>思考 Token: <strong>${escHtml(fmtCompactTokUpper(c?.thinkingTokens ?? 0))}</strong></span><span>回复 Token: <strong>${escHtml(fmtCompactTokUpper(c?.responseTokens ?? 0))}</strong></span>${Number(c?.cacheWriteTokens) > 0 ? `<span>缓存写入: <strong>${escHtml(fmtCompactTokUpper(c.cacheWriteTokens))}</strong></span>` : ""}<span>重试次数: <strong>${escHtml(String(c?.retries ?? 0))}</strong></span><span>会话 ID: <strong>${escHtml(c?.conversationId || "--")}</strong></span><span>Request ID: <strong>${escHtml(c?.requestId || "--")}</strong></span></div>${c?.error ? `<div class="log-detail-err">${escHtml(c.error)}</div>` : ""}</td></tr>` : "";
      return `<tr class="log-row" data-call-key="${escHtml(key)}" data-expanded="${exp ? "1" : "0"}"><td><span class="log-chev">${exp ? "▾" : "▸"}</span>${escHtml(fmtCallTime(c?.timestampMs))}</td><td><div class="log-model-main">${escHtml(c?.model || "Unknown")}</div><div class="log-model-sub">${escHtml(c?.provider || "Antigravity")}</div></td><td>${escHtml(fmtSec(c?.ttftMs))}</td><td>${escHtml(Number.isFinite(tpsVal) && tpsVal > 0 ? Math.round(tpsVal) + " tok/s" : "--")}</td><td><span class="tok-in">${escHtml(fmtCompactTokUpper(c?.inputTokens ?? 0))}</span><span class="tok-sep">/</span><span class="tok-cache">${escHtml(fmtCompactTokUpper(c?.cacheReadTokens ?? 0))}</span><span class="tok-sep">/</span><span class="tok-out">${escHtml(fmtCompactTokUpper(c?.outputTokens ?? 0))}</span></td><td>${escHtml(Number.isFinite(cacheVal) ? cacheVal.toFixed(1) + "%" : "--")}</td><td><span class="log-status-wrap"><span>${escHtml(fmtSec(c?.durationMs))}</span>${pill}</span></td></tr>${detail}`;
    }).join("") : `<tr><td colspan="7" style="text-align:center;padding:18px;opacity:.65">当前时间范围内暂无模型调用日志</td></tr>`;
    return { callModels, count: filtered.length, rowsHtml };
  }

  function renderDashboardLogsOnly() {
    if (!dashboardOpen || !dashboardShadow) return;
    const mount = dashboardShadow.querySelector?.('[data-role="dash-mount"]');
    const tbody = mount?.querySelector?.('[data-role="log-tbody"]');
    if (!tbody) { renderDashboard(); return; }
    const { count, rowsHtml } = buildFilteredCallRowsHtml();
    tbody.innerHTML = rowsHtml;
    const countEl = mount.querySelector?.('[data-role="log-count"]');
    if (countEl) countEl.textContent = `模型调用日志 (${count})`;
    const dirBtn = mount.querySelector?.('[data-role="log-sort-dir"]');
    if (dirBtn) dirBtn.textContent = logSortDir === "asc" ? "↑ 升序" : "↓ 降序";
  }

  function renderDashboard() {
    if (!dashboardOpen || !dashboardShadow) return;
    const surfaceMode = detectSurfaceMode();
    const dashCssKey = `${surfaceMode}:${cfg.themeStyle}`;
    const styleEl = dashboardShadow.querySelector?.("style");
    if (styleEl && (dashCssKey !== lastDashboardCssKey || !styleEl.textContent)) {
      lastDashboardCssKey = dashCssKey;
      styleEl.textContent = buildDashboardCss();
    }
    const mount = dashboardShadow.querySelector?.('[data-role="dash-mount"]');
    if (!mount) return;
    const frameSig = `${surfaceMode}|${dashboardRange}|${dashboardDataVersion}`;
    if (frameSig === lastDashboardFrameSig && mount.children?.length > 0) { syncRangeButtonHighlight(); return; }
    lastDashboardFrameSig = frameSig;

    const d = dashboardData || {};
    const models = Array.isArray(d.models) ? d.models : [];
    const cells = build53WeekCells(Array.isArray(d.days) ? d.days : []);
    const maxTok = Math.max(1, ...models.map((m) => Number(m?.tokens) || 0));
    const ranges = [["today", "今天"], ["week", "本周"], ["30d", "30天"], ["all", "全部"]];
    const sortOpts = [["time", "时间"], ["tps", "速度"], ["ttft", "首字响应"], ["cache", "缓存命中"], ["duration", "耗时"]];
    const { callModels, count: callCount, rowsHtml } = buildFilteredCallRowsHtml();

    const cellsHtml = cells.map((c) => `<span class="h-cell" data-lv="${c.lv}" data-day="${escHtml(c.date)}" title="${escHtml(c.date)}: ${c.requests} 次请求 / ${escHtml(fmtTokens(c.tokens))} Token"></span>`).join("");
    const modelsHtml = models.map((m) => {
      const name = String(m.model || m.name || "Unknown"), tok = Number(m.tokens) || 0;
      const cache = Number.isFinite(m.cacheHitPercent) ? Math.round(m.cacheHitPercent) + "%" : "--";
      return `<div class="model-row"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${escHtml(name)}">${escHtml(name)}</span><div class="m-bar-track"><div class="m-bar-fill" style="width:${Math.max(3, Math.round((tok / maxTok) * 100))}%"></div></div><span style="text-align:right">${escHtml(fmtTokens(tok))}</span><span style="text-align:right;opacity:.8">${escHtml(cache)}</span><span style="text-align:right;font-weight:600">${escHtml(fmtCost(m.costUsd))}</span></div>`;
    }).join("");

    mount.innerHTML = `<div class="backdrop" data-role="dash-backdrop"><div class="modal" data-surface="${surfaceMode}" data-testid="maomao-usage-dashboard"><div class="m-head"><div class="m-title">✦ 喵言喵语 · 用量看板 (53 周热力图)</div><div class="m-ranges">${ranges.map(([id, lb]) => `<button type="button" class="r-btn" data-range="${id}" data-active="${dashboardRange === id ? "1" : "0"}">${lb}</button>`).join("")}<button type="button" class="r-btn" data-role="dash-close">✕</button></div></div><div class="m-body"><div class="kpi-row"><div class="kpi"><div class="kpi-l">总请求数</div><div class="kpi-v">${escHtml(String(d.totalRequests ?? 0))}</div></div><div class="kpi"><div class="kpi-l">累计 Token</div><div class="kpi-v">${escHtml(fmtTokens(d.totalTokens ?? 0))}</div></div><div class="kpi"><div class="kpi-l">缓存命中率</div><div class="kpi-v">${d.cacheHitPercent != null ? Number(d.cacheHitPercent).toFixed(1) + "%" : "--"}</div></div><div class="kpi"><div class="kpi-l">参考费用</div><div class="kpi-v">${escHtml(fmtCost(d.costUsd))}</div></div></div><div class="card"><div class="card-h"><span>53 周活跃热力图</span><span data-role="heatmap-tip" style="font-size:11px;opacity:.72">${hoveredHeatmapDay ? escHtml(hoveredHeatmapDay) : "近 371 天"}</span></div><div class="heat-grid" data-testid="maomao-heatmap-53w">${cellsHtml}</div></div><div class="card"><div class="card-h"><span>模型消耗分布</span></div>${modelsHtml || `<div style="opacity:.65">暂无模型统计记录</div>`}</div><div class="card" data-testid="maomao-call-logs"><div class="card-h"><span data-role="log-count">模型调用日志 (${callCount})</span><div class="log-controls"><select class="log-select" data-role="log-model-filter" aria-label="按模型筛选"><option value=""${logModelFilter === "" ? " selected" : ""}>全部模型</option>${callModels.map((m) => `<option value="${escHtml(m)}"${logModelFilter === m ? " selected" : ""}>${escHtml(m)}</option>`).join("")}</select><select class="log-select" data-role="log-sort-by" aria-label="排序字段">${sortOpts.map(([id, lb]) => `<option value="${id}"${logSortBy === id ? " selected" : ""}>按${lb}</option>`).join("")}</select><button type="button" class="log-dir-btn" data-role="log-sort-dir">${logSortDir === "asc" ? "↑ 升序" : "↓ 降序"}</button></div></div><div class="log-table-wrap"><table class="log-table"><thead><tr><th>时间</th><th>模型 / 提供方</th><th>首字响应</th><th>速度</th><th>输入 / 缓读 / 输出</th><th>缓存命中</th><th>耗时 / 状态</th></tr></thead><tbody data-role="log-tbody">${rowsHtml}</tbody></table></div></div></div></div></div>`;
  }

  function openDashboard() {
    if (!active) return;
    dashboardOpen = true;
    if (!dashboardHost?.isConnected) {
      dashboardHost = document.createElement("div");
      dashboardHost.id = DASHBOARD_ID;
      dashboardHost.style.position = "fixed"; dashboardHost.style.inset = "0"; dashboardHost.style.zIndex = "2147482500";
      document.body.append(dashboardHost);
      dashboardShadow = typeof dashboardHost.attachShadow === "function" ? dashboardHost.attachShadow({ mode: "open" }) : dashboardHost;
      lastDashboardCssKey = ""; lastDashboardFrameSig = "";
      const style = document.createElement("style"), mount = document.createElement("div");
      mount.setAttribute("data-role", "dash-mount");
      dashboardShadow.append(style, mount);

      mount.addEventListener("pointerover", (e) => {
        const tip = e?.target?.closest?.(".h-cell")?.getAttribute("title") || "";
        const label = tip ? mount.querySelector?.('[data-role="heatmap-tip"]') : null;
        if (label) label.textContent = tip;
      });
      mount.addEventListener("change", (e) => {
        const role = e?.target?.getAttribute?.("data-role");
        if (role === "log-model-filter") { logModelFilter = String(e.target.value || ""); expandedCallKey = ""; renderDashboardLogsOnly(); }
        else if (role === "log-sort-by") { logSortBy = String(e.target.value || "time"); renderDashboardLogsOnly(); }
      });
      mount.addEventListener("click", (e) => {
        const target = e?.target;
        if (target?.getAttribute?.("data-role") === "dash-backdrop" || target?.closest?.('[data-role="dash-close"]')) { closeDashboard(); return; }
        const rangeBtn = target?.closest?.("[data-range]");
        if (rangeBtn) { void fetchDashboard(rangeBtn.getAttribute("data-range")); return; }
        if (target?.closest?.('[data-role="log-sort-dir"]')) { logSortDir = logSortDir === "asc" ? "desc" : "asc"; renderDashboardLogsOnly(); return; }
        const logRow = target?.closest?.("tr[data-call-key]");
        if (logRow) { const k = logRow.getAttribute("data-call-key") || ""; expandedCallKey = expandedCallKey === k ? "" : k; renderDashboardLogsOnly(); }
      });
    }
    dashboardHost.style.display = "block";
    renderDashboard();
    void fetchDashboard(dashboardRange);
  }

  function closeDashboard() {
    dashboardOpen = false;
    if (dashboardAbortCtrl) { try { dashboardAbortCtrl.abort(); } catch {} dashboardAbortCtrl = null; }
    if (dashboardHost) dashboardHost.style.display = "none";
  }

  // ---- Network Polling ----
  async function fetchTelemetry(forceNew) {
    if (!active || (!forceNew && fetchInFlight) || !cfg.enabled || !cfg.sidecarBaseUrl || typeof fetch !== "function") return null;
    syncConversationContext(false);
    const cid = detectConversationId();
    const seq = ++telemetryFetchSeq;
    fetchInFlight = true;
    try {
      const res = await fetch(`${cfg.sidecarBaseUrl}/api/maomao/telemetry?conversationId=${encodeURIComponent(cid)}&strict=1&token=${encodeURIComponent(cfg.sidecarToken)}`);
      if (res?.ok) {
        const data = await res.json();
        if (seq !== telemetryFetchSeq || detectConversationId() !== cid) return null;
        if (data && typeof data === "object") {
          telemetryData = data;
          renderToolbar();
          if (popoverOpen) renderPopover();
        }
      }
    } catch {} finally { if (seq === telemetryFetchSeq) fetchInFlight = false; }
    return telemetryData;
  }

  const clearPolling = () => { if (pollTimer) { clearInterval(pollTimer); pollTimer = 0; } };
  function reschedulePolling() {
    clearPolling();
    if (!active || !cfg.enabled || document.hidden || windowBlurred) return;
    pollTimer = setInterval(() => { if (active && !document.hidden && !windowBlurred) void fetchTelemetry(); }, popoverOpen ? cfg.pollOpenMs : cfg.pollClosedMs);
  }

  function syncCompactWidth(anchor) {
    const rect = anchor?.getBoundingClientRect?.();
    if (!rect || rect.width <= 0) return;
    const nextTier = rect.width < 480 ? "icons" : rect.width < 680 ? "medium" : "wide";
    const nextCompact = nextTier === "icons";
    if (nextTier !== densityTier || nextCompact !== compactMode) { densityTier = nextTier; compactMode = nextCompact; renderToolbar(); }
  }

  function ensureMounted() {
    if (!active) return;
    if (!cfg.enabled || cfg.barMode === "off") { unmountToolbar(); return; }
    const anchor = findToolbarAnchor();
    if (!anchor) return;
    yieldedExternal = cfg.barMode === "auto" && hasExternalPulseBar() && !userTakeover;
    const beforeNode = findRightActionGroup(anchor);

    if (!hostEl || !hostEl.isConnected || hostEl.parentElement !== anchor) {
      if (hostEl) hostEl.remove();
      hostEl = document.createElement("span");
      hostEl.id = HOST_ID;
      hostEl.setAttribute("data-maomao-telemetry-bar", "1");
      shadow = typeof hostEl.attachShadow === "function" ? hostEl.attachShadow({ mode: "open" }) : hostEl;
      toolbarRoot = shadow; lastToolbarCssKey = ""; lastToolbarSig = "";
      const style = document.createElement("style"), container = document.createElement("span");
      container.setAttribute("data-role", "tb-container");
      shadow.append(style, container);
      container.addEventListener("click", (e) => {
        e?.stopPropagation?.();
        const role = e?.target?.closest?.("button[data-role]")?.getAttribute("data-role");
        if (!role) return;
        if (role === "takeover") { takeover(); return; }
        if (popoverOpen) closePopover(); else openPopover();
      });
      if (beforeNode && typeof anchor.insertBefore === "function") anchor.insertBefore(hostEl, beforeNode);
      else anchor.append(hostEl);
      if (resizeObs) { try { resizeObs.disconnect(); } catch {} }
      if (typeof ResizeObserver === "function") {
        resizeObs = new ResizeObserver(() => syncCompactWidth(anchor));
        try { resizeObs.observe(anchor); } catch {}
      }
    } else if (beforeNode && hostEl.nextSibling !== beforeNode && typeof anchor.insertBefore === "function") {
      anchor.insertBefore(hostEl, beforeNode);
    }
    syncConversationContext(true);
    syncCompactWidth(anchor);
    renderToolbar();
  }

  function unmountToolbar() {
    if (resizeObs) { try { resizeObs.disconnect(); } catch {} resizeObs = null; }
    if (hostEl) { hostEl.remove(); hostEl = null; }
    shadow = null; toolbarRoot = null; lastToolbarCssKey = ""; lastToolbarSig = "";
  }

  function takeover() {
    userTakeover = true; yieldedExternal = false;
    try { window.localStorage?.setItem(TAKEOVER_STORAGE_KEY, "1"); } catch {}
    renderToolbar();
    return status();
  }

  const SKIP_MUT_SEL = '[data-lexical-editor="true"], [contenteditable="true"], textarea, input, [data-testid="agent-response"], .monaco-editor, .xterm, [data-agy-maomao-ui], #agy-maomao-telemetry-host, #agy-maomao-telemetry-popover-host, #agy-maomao-dashboard-host';
  function scheduleScan() {
    if (!active || scanTimer) return;
    scanTimer = setTimeout(() => { scanTimer = 0; ensureMounted(); }, hostEl?.isConnected ? 180 : 90);
  }

  if (typeof MutationObserver === "function") {
    mutationObs = new MutationObserver((records) => {
      if (!active || !Array.isArray(records) || !records.length) return;
      if (hostEl?.isConnected) {
        for (let i = 0; i < records.length; i++) {
          const t = records[i]?.target;
          const el = t && t.nodeType === 3 ? t.parentElement : t;
          if (!el || typeof el.closest !== "function" || !el.closest(SKIP_MUT_SEL)) { scheduleScan(); return; }
        }
        return;
      }
      scheduleScan();
    });
    try { mutationObs.observe(document.body, { childList: true, subtree: true }); } catch {}

    themeAttrObs = new MutationObserver(() => {
      if (!active || !cfg.enabled || cfg.barMode === "off") return;
      const next = detectSurfaceMode();
      if (next === lastObservedSurface) return;
      lastObservedSurface = next;
      renderToolbar();
      if (popoverOpen) renderPopover();
      if (dashboardOpen) renderDashboard();
    });
    try {
      if (document.documentElement) themeAttrObs.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
      if (document.body) themeAttrObs.observe(document.body, { attributes: true, attributeFilter: ["class", "data-theme"] });
    } catch {}
  }

  addGlobalListener(document, "visibilitychange", () => {
    if (document.hidden) { clearPolling(); stopVialLoop(); }
    else { reschedulePolling(); void fetchTelemetry(); if (popoverOpen) wakeVialLoop(); }
  });
  addGlobalListener(window, "blur", () => { windowBlurred = true; clearPolling(); });
  addGlobalListener(window, "focus", () => { windowBlurred = false; reschedulePolling(); void fetchTelemetry(); });
  addGlobalListener(document, "keydown", (e) => {
    if (e?.key === "Escape") { if (dashboardOpen) closeDashboard(); else if (popoverOpen) closePopover(); }
  });
  addGlobalListener(document, "pointerdown", (e) => {
    if (!popoverOpen || dashboardOpen) return;
    const path = typeof e?.composedPath === "function" ? e.composedPath() : [];
    if (path.includes(hostEl) || path.includes(popoverHost)) return;
    if (e?.target && (hostEl?.contains?.(e.target) || popoverHost?.contains?.(e.target))) return;
    closePopover();
  });

  function update(nextConfig) {
    const prevStyle = cfg.vialStyle;
    cfg = normalizeConfig(nextConfig);
    if (cfg.vialStyle !== prevStyle) vialStyle = cfg.vialStyle;
    if (cfg.takeoverExternal) userTakeover = true;
    if (!cfg.enabled || cfg.barMode === "off") {
      closeDashboard(); closePopover(); clearPolling(); unmountToolbar();
      return status();
    }
    ensureMounted();
    if (popoverOpen) renderPopover();
    if (dashboardOpen) renderDashboard();
    reschedulePolling();
    return status();
  }

  function destroy() {
    active = false;
    clearPolling(); stopVialLoop();
    if (scanTimer) { clearTimeout(scanTimer); scanTimer = 0; }
    try { mutationObs?.disconnect(); } catch {} mutationObs = null;
    try { themeAttrObs?.disconnect(); } catch {} themeAttrObs = null;
    for (let i = 0; i < globalListeners.length; i++) {
      const [tgt, type, fn, opts] = globalListeners[i];
      try { tgt.removeEventListener(type, fn, opts); } catch {}
    }
    globalListeners.length = 0;
    unmountToolbar();
    if (popoverHost) { popoverHost.remove(); popoverHost = null; popoverShadow = null; }
    if (dashboardAbortCtrl) { try { dashboardAbortCtrl.abort(); } catch {} dashboardAbortCtrl = null; }
    dashboardCache.clear();
    if (dashboardHost) { dashboardHost.remove(); dashboardHost = null; dashboardShadow = null; }
    lastToolbarCssKey = lastPopoverCssKey = lastDashboardCssKey = lastToolbarSig = lastPopoverSig = lastDashboardFrameSig = "";
    vialCanvas = null; vialCtx = null; cachedCanvasRect = null;
    delete window[KEY];
    return { removed: true };
  }

  function status() {
    return {
      applied: active, rev: REV, owner: cfg.owner, enabled: cfg.enabled,
      mounted: Boolean(hostEl?.isConnected), barMode: cfg.barMode, surfaceMode: detectSurfaceMode(),
      densityTier: cfg.barMode === "icons" ? "icons" : cfg.barMode === "full" ? "wide" : densityTier,
      compact: cfg.barMode === "icons" || (cfg.barMode === "auto" && compactMode),
      yielded: yieldedExternal, popoverOpen, dashboardOpen, vialStyle,
      vialSleeping: vialEngine.isSleeping(), vialRafActive: Boolean(vialRaf),
    };
  }

  if (cfg.enabled && cfg.barMode !== "off") { ensureMounted(); reschedulePolling(); void fetchTelemetry(); }

  const handle = {
    rev: REV, owner: cfg.owner, lastSeen: Date.now(),
    touch() { handle.lastSeen = Date.now(); return true; },
    update, destroy, status, openPopover, closePopover, openDashboard, closeDashboard,
    takeover, refresh: fetchTelemetry, rescan: ensureMounted,
    getState: () => ({ data: telemetryData, quota: telemetryData?.quota || null, working: detectWorkingState(), conversationId: detectConversationId(), vialStyle, popoverOpen }),
  };
  window[KEY] = handle;
  return status();
}

const installTelemetryBar = vm.runInThisContext(
  "(" +
    installTelemetryBarTemplate
      .toString()
      .replace(/^function\s+installTelemetryBarTemplate\s*\(/, "function installTelemetryBar(")
      .replace("/*__VIAL_ENGINE__*/", createVialEngineSource()) +
    ")",
  { filename: __filename }
);

module.exports = { TELEMETRY_BAR_REV: 8, createVialEngineSource, installTelemetryBar };
