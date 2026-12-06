// MIT License — Clean-room embedded desktop companion module for Antigravity Star Suite.
// Serialized into the Antigravity host window via CDP (Function.prototype.toString()).
// MUST remain 100% self-contained inside installEmbeddedPet (no external requires or closures).

const EMBEDDED_PET_REV = 5;
const EMBEDDED_PET_GLOBAL_KEY = "__agyMaomaoPet";

const EMBEDDED_PET_ASSETS = {
  pet: ["idle.png", "blink.png", "proud-v3.png", "sad-v3.png"],
  audio: [
    "original-press.wav", "original-release.wav",
    "bubble-pop-press.wav", "bubble-pop-release.wav",
    "wood-tap-press.wav", "wood-tap-release.wav",
    "interaction-press.wav", "interaction-release.wav",
  ],
  dialogue: ["zh-CN.json"],
};

function installEmbeddedPet(rawConfig) {
  const GLOBAL_KEY = "__agyMaomaoPet", PET_REV = 5, ROOT_ID = "agy-maomao-pet-root";
  const STORAGE_KEY = "agy.maomao.pet.pos.v1";
  const EDGE_MARGIN = 0, BOTTOM_MARGIN = 0, SNAP_RADIUS = 120, BASE_PET_WIDTH = 176, PET_ASPECT = 1146 / 1372;

  const win = typeof window !== "undefined" ? window : globalThis;
  const doc = typeof document !== "undefined" ? document : null;
  if (!doc) return { applied: false, reason: "no-document", rev: PET_REV };

  const SOUND_PACKS = {
    original: { press: "original-press.wav", release: "original-release.wav", gain: 1.0 },
    "bubble-pop": { press: "bubble-pop-press.wav", release: "bubble-pop-release.wav", gain: 0.55 },
    "wood-tap": { press: "wood-tap-press.wav", release: "wood-tap-release.wav", gain: 0.55 },
    "soft-spring": { press: "interaction-press.wav", release: "interaction-release.wav", gain: 0.55 },
    interaction: { press: "interaction-press.wav", release: "interaction-release.wav", gain: 0.55 },
  };

  const DEFAULT_DIALOGUE = {
    idle: [
      "才、才不是特意陪你的！", "本喵可是星语猫猫，记住啦。", "Token 可以省，夸夸不能省。",
      "怎么，又被本喵可爱到了？", "少熬夜！才不是担心你呢。", "代码写累了？准你摸一下耳朵。",
      "看什么看，本喵只是在等你。", "哼，这么安静，是在憋大招？", "星星归天空，本喵归……才不告诉你！",
      "人类，今天也要记得喝水。", "本喵没摸鱼，只是在进行低功耗推理。", "先保存文件，再夸本喵，两件都很重要。",
      "报错红了？别慌，本喵的脸可没红。", "提交之前看一眼 diff，少掉两根头发。", "你说收到，本喵说喵到。",
      "星星有引力，本喵有脾气。", "才没有等你回来，窗口刚好开着而已。", "晚点再走嘛，本喵还有一颗星星没数完。",
    ],
    thinking: ["思考中…别催，在长脑子了。", "思考中…本喵认真起来，你可看好了。", "思考中…让我捋捋，脑袋还没冒烟呢。", "思考中…喵式推理中，先别揪耳朵。", "思考中…聪明猫猫也要想一下的嘛。"],
    success: ["又走完一步啦，夸本喵！", "小小一步，得意一下怎么了？", "这一步完成了，本喵记着呢。"],
    proud: ["哼，天才猫猫得意一下怎么了？", "看吧，本喵就是这么厉害。", "不许偷笑，快夸本喵可爱！"],
    warning: ["额度偏低啦，省着点用！才不是怕你不够。", "注意额度窗口哦，别太逞强啦。"],
    error: ["这步没走通，陪你再看看。", "哼，报错而已，一起查就是了。", "本喵也会卡壳，不许笑！"],
    crying: ["才、才没哭！眼睛在散热！", "只是想要夸夸，才没委屈呢。", "哼，摸摸头就原谅你。"],
    petting: ["只准摸一下……再一下也行。", "哼，手法还算合格。", "谁、谁在呼噜？反正不是本喵。"],
    dragged: ["本喵会走路！放下来啦。", "轻点拎，呆毛要乱了！"],
    pressed: ["喵？有事求本喵？", "哼，戳到聪明猫猫了。"],
    release: ["站稳了！才没有晃。", "本喵的弹性，满分。"],
  };

  const SVG_EFFECTS = {
    heart: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M24 41 7 25C-4 12 12 1 24 13 36 1 52 12 41 25Z" fill="#f5a8d4" stroke="#b867a7" stroke-width="2.5" stroke-linejoin="round"/><path d="M11 16q3-5 7-1" fill="none" stroke="#fff2fa" stroke-width="3" stroke-linecap="round"/></svg>',
    sparkle: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="m32 5 7 20 20 7-20 7-7 20-7-20L5 32l20-7Z" fill="#fff4b5" stroke="#c69b3c" stroke-width="2.5"/><path d="m32 14 5 13 13 5-13 5-5 13-5-13-13-5 13-5Z" fill="#c2dcff"/><path d="m32 14 5 13 13 5H32Z" fill="#f0b0f4"/></svg>',
    teardrop: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 44"><path d="M16 3C13 13 4 21 4 29a12 12 0 0 0 24 0c0-8-9-16-12-26Z" fill="#9ce1f5" stroke="#61b5d5" stroke-width="2.5"/><ellipse cx="12" cy="27" rx="3" ry="5" fill="#edfbff"/></svg>',
    thinking: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 88 48"><path d="M19 5h49a14 14 0 0 1 0 28H31l-9 9 1-9h-4a14 14 0 0 1 0-28Z" fill="#faf7ff" stroke="#b5a7e4" stroke-width="2"/><g fill="#8271c9"><circle cx="29" cy="19" r="3.2"/><circle cx="44" cy="19" r="3.2"/><circle cx="59" cy="19" r="3.2"/></g></svg>',
  };

  const FALLBACK_CAT_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 156" aria-hidden="true">' +
    '<defs><linearGradient id="agyCatGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e9ddff"/><stop offset="100%" stop-color="#c3aef7"/></linearGradient></defs>' +
    '<path d="M44 58 34 18l36 22c12-4 28-4 40 0l36-22-10 40c12 14 18 32 16 52-3 24-28 38-62 38s-59-14-62-38c-2-20 4-38 16-52Z" fill="url(#agyCatGrad)" stroke="#6d56b0" stroke-width="4" stroke-linejoin="round"/>' +
    '<path d="M48 48 44 27l19 12Z" fill="#f7b7df"/><path d="M132 48l4-21-19 12Z" fill="#f7b7df"/>' +
    '<circle cx="67" cy="84" r="7" fill="#3a2c63"/><circle cx="113" cy="84" r="7" fill="#3a2c63"/>' +
    '<circle cx="69" cy="81" r="2.2" fill="#fff"/><circle cx="115" cy="81" r="2.2" fill="#fff"/>' +
    '<path d="M84 96q6 6 12 0" fill="none" stroke="#5c4498" stroke-width="3" stroke-linecap="round"/>' +
    '<ellipse cx="52" cy="96" rx="8" ry="4.5" fill="#f5a8d4" opacity="0.7"/><ellipse cx="128" cy="96" rx="8" ry="4.5" fill="#f5a8d4" opacity="0.7"/>' +
    '<path d="m90 22 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" fill="#ffe999" stroke="#c89a38" stroke-width="1.5"/></svg>';

  const clamp = (num, def, min, max) => { const n = Number(num); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def; };

  function normalizeConfig(input, prev) {
    const src = input && typeof input === "object" ? input : {};
    const nested = src.embeddedPet && typeof src.embeddedPet === "object" ? src.embeddedPet : {};
    const m = Object.assign({}, prev || {}, src, nested);
    const rawDock = String(m.dock || "right").toLowerCase();
    const rawPack = String(m.soundPack || m.soundSet || "original").toLowerCase();
    return {
      owner: typeof m.owner === "string" && m.owner ? m.owner : prev?.owner || "maomao-pet",
      enabled: m.enabled !== false,
      scale: Math.round(clamp(m.scale, 100, 60, 160)),
      dock: rawDock === "left" || rawDock === "free" ? rawDock : "right",
      snap: m.snap !== false,
      opacity: Math.round(clamp(m.opacity, 100, 20, 100)),
      soundEnabled: m.soundEnabled !== undefined ? Boolean(m.soundEnabled) : m.sound !== false,
      soundPack: SOUND_PACKS[rawPack] ? rawPack : "original",
      volume: Math.round(clamp(m.volume, 60, 0, 100)),
      showBubbles: m.showBubbles !== undefined ? Boolean(m.showBubbles) : m.bubbleOn !== false,
      hideWhenZen: m.hideWhenZen !== false,
      reducedMotion: Boolean(m.reducedMotion),
      assetBaseUrl: typeof m.assetBaseUrl === "string" ? m.assetBaseUrl.trim() : "",
      sidecarBaseUrl: typeof m.sidecarBaseUrl === "string" ? m.sidecarBaseUrl.trim().replace(/\/+$/, "") : "",
      sidecarToken: typeof m.sidecarToken === "string" ? m.sidecarToken.trim() : "",
      dialogue: m.dialogue && typeof m.dialogue === "object" ? m.dialogue : null,
      quipProbability: clamp(m.quipProbability, 0.15, 0, 1),
      telemetryPollMs: Math.round(clamp(m.telemetryPollMs, 8000, 1500, 60000)),
    };
  }

  function buildAssetUrl(base, kind, file) {
    if (!base || !file) return "";
    const ek = encodeURIComponent(kind), ef = encodeURIComponent(file);
    if (/[?&]kind=$/i.test(base)) return base + ek + "&file=" + ef;
    if (/[?&]kind=/i.test(base)) return base + "&file=" + ef;
    return (base.includes("/asset") ? base : base.replace(/\/+$/, "") + "/asset") + (base.includes("?") ? "&" : "?") + "kind=" + ek + "&file=" + ef;
  }
  const buildApiUrl = (c, p) => (!c.sidecarBaseUrl ? "" : c.sidecarBaseUrl + p + (c.sidecarToken ? "?token=" + encodeURIComponent(c.sidecarToken) : ""));
  const parseTimestampMs = (raw) => {
    if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) return raw < 1e12 ? Math.round(raw * 1000) : Math.round(raw);
    if (typeof raw === "string" && raw.trim()) { const p = Date.parse(raw.trim()); if (Number.isFinite(p) && p > 0) return p; }
    return null;
  };
  function formatResetCountdown(resetAt, nowMs) {
    const targetMs = parseTimestampMs(resetAt);
    if (targetMs === null) return "";
    const diffMs = targetMs - (typeof nowMs === "number" ? nowMs : Date.now());
    if (!Number.isFinite(diffMs)) return "";
    if (diffMs <= 0) return "即将重置";
    const totalMin = Math.ceil(diffMs / 60000);
    if (totalMin < 60) return totalMin + "m 后重置";
    const hrs = Math.floor(totalMin / 60), mins = totalMin % 60;
    if (hrs < 24) return hrs + "h" + (mins > 0 ? " " + mins + "m" : "") + " 后重置";
    const days = Math.floor(hrs / 24), remH = hrs % 24;
    return days + "天" + (remH > 0 ? " " + remH + "h" : "") + " 后重置";
  }
  const normPct = (v) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(100, Number(v.toFixed(1)))) : null);

  function normalizeQuotaSnapshot(raw) {
    if (!raw || typeof raw !== "object") return null;
    const src = (raw.quota && typeof raw.quota === "object" ? raw.quota : null) || (raw.quotas && typeof raw.quotas === "object" ? raw.quotas : null) || raw;
    const groups = [];
    for (let i = 0; i < (Array.isArray(src.groups) ? src.groups.length : 0); i++) {
      const g = src.groups[i];
      if (!g || typeof g !== "object") continue;
      const w = g.windows && typeof g.windows === "object" ? g.windows : {};
      const w5 = w["5h"] || w.fiveHour || {}, ww = w.weekly || w["7d"] || {};
      const readR = (x) => normPct(typeof x.remaining === "number" ? x.remaining : typeof x.remainingFraction === "number" ? x.remainingFraction * 100 : null);
      groups.push({
        id: String(g.id || "pool-" + i), name: String(g.name || g.displayName || "Gemini Models"),
        fiveHour: { remaining: readR(w5), resetAt: parseTimestampMs(w5.resetAt ?? w5.resetTimeMs) },
        weekly: { remaining: readR(ww), resetAt: parseTimestampMs(ww.resetAt ?? ww.resetTimeMs) },
      });
    }
    if (!groups.length && (typeof src.fiveHour === "number" || typeof src.weekly === "number")) {
      groups.push({ id: "gemini-pro", name: "Gemini Models", fiveHour: { remaining: normPct(src.fiveHour), resetAt: parseTimestampMs(src.fiveHourResetAt) }, weekly: { remaining: normPct(src.weekly), resetAt: parseTimestampMs(src.weeklyResetAt) } });
    }
    return { status: String(src.status || (groups.length ? "ready" : "quota-unavailable")), online: Boolean(src.online), cached: Boolean(src.cached), stale: Boolean(src.stale), fetchedAt: parseTimestampMs(src.fetchedAt), observedAt: parseTimestampMs(src.observedAt), groups };
  }

  const initialCfg = normalizeConfig(rawConfig, null);
  if (win[GLOBAL_KEY]) {
    const existing = win[GLOBAL_KEY];
    if (!initialCfg.enabled) { try { existing.destroy(); } catch {} return { applied: false, disabled: true, rev: PET_REV }; }
    if (existing.owner === initialCfg.owner && existing.rev === PET_REV && existing.status?.().applied) {
      existing.touch?.(); existing.update(rawConfig); return existing.status();
    }
    try { existing.destroy(); } catch {}
  } else if (!initialCfg.enabled) return { applied: false, disabled: true, rev: PET_REV };

  try { doc.getElementById?.(ROOT_ID)?.remove?.(); } catch {}

  let cfg = initialCfg, destroyed = false, visible = true, paused = false;
  let windowFocused = typeof doc.hasFocus === "function" ? doc.hasFocus() !== false : true;
  let docHidden = Boolean(doc.hidden);
  let persistentState = "idle", transientState = null, activeExpression = null, isBlinking = false;
  let bubbleOpen = false, bubbleMode = "quip", bubbleHover = false;
  let currentBubbleText = "", currentBubbleMeta = "", currentBubbleTone = "normal";
  let currentFacing = "right", currentMirrored = false, currentSurfaceMode = "light";
  let latestQuota = null, quotaFetchedAt = 0, quotaLoading = false, quotaPoolIdx = 0;
  const frameReady = { idle: false, blink: false, proud: false, sad: false };
  const frameFailed = { idle: false, blink: false, proud: false, sad: false };
  let idleRetryCount = 0;

  const dialogueBank = {};
  for (const k of Object.keys(DEFAULT_DIALOGUE)) dialogueBank[k] = DEFAULT_DIALOGUE[k].slice();
  const lastLineByKind = new Map();
  function mergeDialogue(source) {
    if (!source || typeof source !== "object") return;
    const lines = source.lines && typeof source.lines === "object" ? source.lines : source;
    for (const k of Object.keys(lines)) {
      if (Array.isArray(lines[k])) { const clean = lines[k].filter((x) => typeof x === "string" && x.trim().length > 0); if (clean.length) dialogueBank[k] = clean; }
    }
  }
  if (cfg.dialogue) mergeDialogue(cfg.dialogue);

  function pickLine(kind) {
    const norm = kind === "sad" ? "crying" : kind;
    const pool = (dialogueBank[norm]?.length ? dialogueBank[norm] : null) || dialogueBank.idle || DEFAULT_DIALOGUE.idle;
    const prev = lastLineByKind.get(norm);
    const list = pool.length > 1 ? pool.filter((x) => x !== prev) : pool;
    const line = (list.length ? list : pool)[Math.floor(Math.random() * (list.length || pool.length))];
    lastLineByKind.set(norm, line);
    return line;
  }

  function detectHostDark() {
    try {
      const h = doc.documentElement, b = doc.body;
      const ht = String(h?.getAttribute?.("data-theme") || "").toLowerCase();
      const bt = String(b?.getAttribute?.("data-theme") || "").toLowerCase();
      if (ht === "dark" || bt === "dark") return true;
      if (ht === "light" || bt === "light") return false;
      if (h?.classList?.contains?.("dark") || h?.classList?.contains?.("dark-theme") || b?.classList?.contains?.("dark") || b?.classList?.contains?.("dark-theme")) return true;
      if (h?.classList?.contains?.("light") || h?.classList?.contains?.("light-theme") || b?.classList?.contains?.("light") || b?.classList?.contains?.("light-theme")) return false;
      if (typeof win.matchMedia === "function") return Boolean(win.matchMedia("(prefers-color-scheme: dark)")?.matches);
    } catch {}
    return false;
  }
  function detectSurfaceMode() {
    let isGlass = false;
    try { isGlass = Boolean(doc.documentElement?.classList?.contains?.("agy-dream-active-v2") || doc.getElementById?.("agy-dream-wallpaper-v2")); } catch {}
    const isDark = detectHostDark();
    return isGlass ? (isDark ? "glass-dark" : "glass-light") : (isDark ? "dark" : "light");
  }

  let blinkTimer = null, blinkOffTimer = null, bubbleTimer = null, expressionTimer = null, transientTimer = null;
  let telemetryTimer = null, obsDebounceTimer = null, idleRetryTimer = null, snapTransitionTimer = null;
  let mutObserver = null, themeObserver = null;
  const particleTimers = new Set(), cleanups = [];
  const on = (target, evt, fn, opts) => {
    if (!target || typeof target.addEventListener !== "function") return;
    target.addEventListener(evt, fn, opts);
    cleanups.push(() => { try { target.removeEventListener?.(evt, fn, opts); } catch {} });
  };

  // Pooled Audio playback (zero per-click Audio element leaks!)
  let activeAudio = null;
  const audioPool = new Map();
  const lastAudioAtByPhase = { press: 0, release: 0 };
  function stopAudio() {
    if (activeAudio) { try { activeAudio.pause?.(); activeAudio.currentTime = 0; } catch {} activeAudio = null; }
  }
  function playSound(phase) {
    if (destroyed || !cfg.soundEnabled || cfg.volume <= 0 || !cfg.assetBaseUrl) return;
    const key = phase === "release" ? "release" : "press", now = Date.now();
    if (now - (lastAudioAtByPhase[key] || 0) < 45) return;
    lastAudioAtByPhase[key] = now;
    const pack = SOUND_PACKS[cfg.soundPack] || SOUND_PACKS.original;
    const url = buildAssetUrl(cfg.assetBaseUrl, "audio", key === "release" ? pack.release : pack.press);
    if (!url) return;
    const AudioCtor = typeof win.Audio === "function" ? win.Audio : typeof Audio === "function" ? Audio : null;
    if (!AudioCtor) return;
    stopAudio();
    try {
      let audio = audioPool.get(url);
      if (!audio) {
        if (audioPool.size >= 8) audioPool.clear();
        audio = new AudioCtor(url);
        audioPool.set(url, audio);
      } else {
        try { audio.currentTime = 0; } catch {}
      }
      audio.volume = clamp((cfg.volume / 100) * pack.gain, 0.5, 0, 1);
      activeAudio = audio;
      audio.play?.()?.catch?.(() => {});
    } catch {}
  }

  const viewportSize = () => ({ w: Math.max(320, Number(win.innerWidth) || Number(doc.documentElement?.clientWidth) || 1280), h: Math.max(240, Number(win.innerHeight) || Number(doc.documentElement?.clientHeight) || 720) });
  const petDimensions = () => { const r = cfg.scale / 100, w = Math.round(BASE_PET_WIDTH * r); return { width: w, height: Math.round(w * PET_ASPECT), scaleRatio: r }; };
  function defaultPositionForDock(dockMode) {
    const { w, h } = viewportSize(), { width, height } = petDimensions();
    const y = Math.max(EDGE_MARGIN, h - height - BOTTOM_MARGIN);
    return dockMode === "left" ? { x: EDGE_MARGIN, y, dockedSide: "left" } : { x: Math.max(EDGE_MARGIN, w - width - EDGE_MARGIN), y, dockedSide: dockMode === "free" ? "" : "right" };
  }
  function clampPosition(x, y) {
    const { w, h } = viewportSize(), { width, height } = petDimensions();
    const maxX = Math.max(EDGE_MARGIN, w - width - EDGE_MARGIN), maxY = Math.max(EDGE_MARGIN, h - height - EDGE_MARGIN);
    return { x: Math.round(clamp(x, maxX, EDGE_MARGIN, maxX)), y: Math.round(clamp(y, maxY, EDGE_MARGIN, maxY)) };
  }
  function loadSavedPosition() {
    try { const raw = win.localStorage?.getItem?.(STORAGE_KEY); if (!raw) return null; const p = JSON.parse(raw); return p && typeof p.x === "number" && typeof p.y === "number" ? p : null; } catch { return null; }
  }
  function savePosition() {
    try { const { w, h } = viewportSize(); win.localStorage?.setItem?.(STORAGE_KEY, JSON.stringify({ x: posX, y: posY, dockedSide, vw: w, vh: h })); } catch {}
  }

  let posX = 0, posY = 0, dockedSide = cfg.snap && cfg.dock !== "free" ? cfg.dock : "";
  {
    const saved = loadSavedPosition();
    if (saved) {
      const c = clampPosition(saved.x, saved.y); posX = c.x; posY = c.y;
      if (cfg.snap && cfg.dock !== "free" && (saved.dockedSide === "left" || saved.dockedSide === "right")) {
        const flush = defaultPositionForDock(saved.dockedSide); posX = flush.x; posY = flush.y; dockedSide = flush.dockedSide;
      } else dockedSide = "";
    } else {
      const def = defaultPositionForDock(cfg.dock); posX = def.x; posY = def.y; dockedSide = cfg.snap && cfg.dock !== "free" ? def.dockedSide : "";
    }
  }

  const mk = (tag, cls, attrs, text) => {
    const el = doc.createElement(tag);
    if (cls) el.className = cls;
    if (attrs) for (const k of Object.keys(attrs)) el.setAttribute(k, String(attrs[k]));
    if (text !== undefined) el.textContent = text;
    return el;
  };

  const host = doc.createElement("div");
  host.id = ROOT_ID;
  host.setAttribute("data-agy-maomao-pet", "1");
  host.setAttribute("data-owner", cfg.owner);
  host.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;overflow:visible;z-index:2147483000;pointer-events:none;contain:layout style;";
  const shadow = typeof host.attachShadow === "function" ? host.attachShadow({ mode: "open" }) : host;

  const styleEl = doc.createElement("style");
  styleEl.textContent = `:host{all:initial;position:fixed;left:0;top:0;width:0;height:0;overflow:visible;z-index:2147483000;pointer-events:none;font-family:"Microsoft YaHei UI","PingFang SC","Segoe UI",system-ui,sans-serif;}
*{box-sizing:border-box;}[hidden]{display:none !important;}
.pet-stage{--pet-width:176px;--pet-scale:1;--pet-bubble-scale:1;--pet-opacity:1;position:fixed;left:0;top:0;width:var(--pet-width);opacity:var(--pet-opacity);pointer-events:none;user-select:none;-webkit-user-select:none;will-change:transform;transform:translate3d(0,0,0);}
.pet-stage[data-snapping="true"]{transition:transform 320ms cubic-bezier(.22,1.18,.36,1);}
.pet-stage[data-hidden="true"]{display:none !important;}
.pet-stage[data-paused="true"],.pet-stage[data-paused="true"] *{animation-play-state:paused !important;}
.pet-stage[data-reduced-motion="true"],.pet-stage[data-reduced-motion="true"] *{animation:none !important;transition:none !important;}
@media (prefers-reduced-motion:reduce){.pet-stage,.pet-stage *{animation:none !important;transition:none !important;}}
.pet-hit{position:relative;width:100%;pointer-events:auto;cursor:grab;touch-action:none;outline:none;}
.pet-hit:active,.pet-stage[data-state="dragged"] .pet-hit{cursor:grabbing;}
.pet-hit:focus-visible{outline:2px solid rgba(176,146,245,.85);border-radius:16px;}
.pet-motion{position:relative;width:100%;transform-origin:50% 100%;}
.pet-stage[data-state="idle"] .pet-motion{animation:agy-pet-breath 4.2s ease-in-out infinite;}
.pet-stage[data-state="thinking"] .pet-motion{animation:agy-pet-ponder 3.2s ease-in-out infinite;}
.pet-stage[data-state="success"] .pet-motion{animation:agy-pet-duang 680ms ease-out 1 both;}
.pet-stage[data-state="warning"] .pet-motion,.pet-stage[data-state="error"] .pet-motion{animation:agy-pet-worry 3.4s ease-in-out infinite;}
.pet-stage[data-state="release"] .pet-motion{animation:agy-pet-rebound 520ms cubic-bezier(.22,1.25,.36,1) 1 both;}
.pet-stage[data-state="petting"] .pet-motion{animation:agy-pet-nuzzle 1.4s ease-in-out 1 both;}
.pet-face{position:relative;width:100%;aspect-ratio:1372/1146;line-height:0;transform-origin:50% 100%;transform:none;transition:transform 240ms cubic-bezier(.22,.7,.3,1),scale 170ms cubic-bezier(.2,.85,.3,1.35);scale:1;}
.pet-stage[data-facing="left"] .pet-face{transform:rotateY(180deg);}
.pet-stage[data-pressed="true"]:not([data-state="dragged"]) .pet-face{scale:1.07 .87;}
.pet-frame{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block;user-select:none;-webkit-user-drag:none;pointer-events:none;}
.pet-frame--idle{opacity:1;}.pet-frame--blink,.pet-frame--proud,.pet-frame--sad{opacity:0;}
.pet-stage[data-blink="true"] .pet-frame--blink{opacity:1;}.pet-stage[data-blink="true"] .pet-frame--idle{opacity:0;}
.pet-stage[data-expression="proud"] .pet-frame--proud{opacity:1;}.pet-stage[data-expression="proud"] .pet-frame--idle,.pet-stage[data-expression="proud"] .pet-frame--blink{opacity:0;}
.pet-stage[data-expression="sad"] .pet-frame--sad{opacity:1;}.pet-stage[data-expression="sad"] .pet-frame--idle,.pet-stage[data-expression="sad"] .pet-frame--blink{opacity:0;}
.pet-fallback{position:absolute;inset:4%;display:none;align-items:center;justify-content:center;pointer-events:none;}
.pet-fallback svg,.pet-particle svg{width:100%;height:100%;display:block;}
.pet-stage[data-fallback="svg"] .pet-fallback{display:flex;}.pet-stage[data-fallback="svg"] .pet-frame{opacity:0 !important;}
.pet-thinking-dots{position:absolute;top:4%;right:1%;left:auto;width:28%;opacity:0;pointer-events:none;transition:opacity 180ms ease;}
.pet-thinking-dots svg{width:100%;height:auto;display:block;transform:scaleX(1);transform-origin:50% 50%;}
.pet-stage[data-facing="left"] .pet-thinking-dots{left:1%;right:auto;}
.pet-stage[data-facing="left"] .pet-thinking-dots svg{transform:scaleX(-1);}
.pet-stage[data-state="thinking"] .pet-thinking-dots{opacity:1;animation:agy-pet-float 1.9s ease-in-out infinite;}
.pet-particles{position:absolute;inset:-14% -12% 0 -12%;pointer-events:none;overflow:visible;}
.pet-particle{position:absolute;width:calc(26px * var(--pet-scale));height:calc(26px * var(--pet-scale));pointer-events:none;animation:agy-pet-particle 1150ms cubic-bezier(.18,.85,.3,1) forwards;}
.pet-bubble{--b-title:#7c52bd;--b-close:#7c62ac;--b-close-hv:#4d2f82;--b-close-hvbg:rgba(138,108,210,.2);--b-div:rgba(154,122,214,.34);--b-pool:#5a3a96;--b-nav-bd:rgba(176,146,232,.55);--b-nav-bg:rgba(255,255,255,.72);--b-nav-fg:#6a48a8;--b-nav-hv:rgba(232,218,255,.9);--b-muted:#846aa8;--b-lbl:#6c4d9c;--b-pct:#6e44c2;--b-low:#b9751c;--b-crit:#c73e6a;--b-unk:#8c7ea6;--b-trk:rgba(212,194,240,.72);--b-trks:inset 0 1px 2px rgba(96,62,148,.16);--b-fill:linear-gradient(90deg,#7778ff,#b47dff,#f1a5e6);--b-qtxt:#66429c;--b-tail:#f2e8ff;--b-tail-bd:rgba(184,154,244,.78);position:absolute;bottom:calc(100% + 34px * var(--pet-bubble-scale));left:50%;transform:translateX(-50%) translateY(8px) scale(.84);width:calc(248px * var(--pet-bubble-scale));max-width:min(calc(280px * var(--pet-bubble-scale)),calc(100vw - 28px));padding:calc(11px * var(--pet-bubble-scale)) calc(14px * var(--pet-bubble-scale));border-radius:calc(18px * var(--pet-bubble-scale));border:1.5px solid rgba(184,154,244,.78);background:radial-gradient(circle at 16% 20%,rgba(250,224,255,.94) 0,transparent 42%),radial-gradient(circle at 86% 78%,rgba(218,232,255,.92) 0,transparent 46%),linear-gradient(135deg,rgba(255,250,255,.98),rgba(238,230,255,.97));color:#4d2f82;box-shadow:inset 0 1px 0 rgba(255,255,255,.92),0 8px 24px rgba(58,36,108,.22),0 0 14px rgba(182,146,250,.3);pointer-events:none;cursor:pointer;opacity:0;transition:opacity 180ms ease,transform 220ms cubic-bezier(.2,.85,.3,1.2);z-index:5;}
.pet-bubble[data-open="true"]{opacity:1;transform:translateX(-50%) translateY(0) scale(1);pointer-events:auto;}
.pet-stage[data-align="right"] .pet-bubble{left:auto;right:6px;transform:translateY(8px) scale(.84);transform-origin:85% 100%;}
.pet-stage[data-align="right"] .pet-bubble[data-open="true"],.pet-stage[data-align="left"] .pet-bubble[data-open="true"]{transform:translateY(0) scale(1);}
.pet-stage[data-align="left"] .pet-bubble{left:6px;right:auto;transform:translateY(8px) scale(.84);transform-origin:15% 100%;}
.pet-stage[data-vpos="below"] .pet-bubble{bottom:auto;top:calc(100% + 34px * var(--pet-bubble-scale));}
.pet-bubble-tail{position:absolute;left:0;right:0;bottom:0;height:0;pointer-events:none;}
.pet-stage[data-vpos="below"] .pet-bubble-tail{bottom:auto;top:0;}
.pet-tail-dot{position:absolute;border-radius:50%;background:var(--b-tail);border:1.5px solid var(--b-tail-bd);box-shadow:0 2px 8px rgba(90,62,154,.2);}
.pet-tail-dot--lg{width:calc(16px * var(--pet-bubble-scale));height:calc(13px * var(--pet-bubble-scale));bottom:calc(-15px * var(--pet-bubble-scale));left:52%;transform:translateX(-50%);}
.pet-tail-dot--md{width:calc(11px * var(--pet-bubble-scale));height:calc(9px * var(--pet-bubble-scale));bottom:calc(-25px * var(--pet-bubble-scale));left:48%;transform:translateX(-50%);}
.pet-tail-dot--sm{width:calc(7px * var(--pet-bubble-scale));height:calc(6px * var(--pet-bubble-scale));bottom:calc(-33px * var(--pet-bubble-scale));left:44%;transform:translateX(-50%);}
.pet-stage[data-align="right"] .pet-tail-dot--lg{left:auto;right:calc(36px * var(--pet-bubble-scale));transform:none;}
.pet-stage[data-align="right"] .pet-tail-dot--md{left:auto;right:calc(48px * var(--pet-bubble-scale));transform:none;}
.pet-stage[data-align="right"] .pet-tail-dot--sm{left:auto;right:calc(56px * var(--pet-bubble-scale));transform:none;}
.pet-stage[data-align="left"] .pet-tail-dot--lg{left:calc(36px * var(--pet-bubble-scale));right:auto;transform:none;}
.pet-stage[data-align="left"] .pet-tail-dot--md{left:calc(48px * var(--pet-bubble-scale));right:auto;transform:none;}
.pet-stage[data-align="left"] .pet-tail-dot--sm{left:calc(56px * var(--pet-bubble-scale));right:auto;transform:none;}
.pet-stage[data-vpos="below"] .pet-tail-dot--lg{bottom:auto;top:calc(-15px * var(--pet-bubble-scale));}
.pet-stage[data-vpos="below"] .pet-tail-dot--md{bottom:auto;top:calc(-25px * var(--pet-bubble-scale));}
.pet-stage[data-vpos="below"] .pet-tail-dot--sm{bottom:auto;top:calc(-33px * var(--pet-bubble-scale));}
.pet-bubble[data-surface="glass-light"]{border-color:rgba(176,144,242,.66);background:radial-gradient(circle at 16% 20%,rgba(250,224,255,.62) 0,transparent 44%),radial-gradient(circle at 86% 78%,rgba(218,232,255,.58) 0,transparent 48%),linear-gradient(135deg,rgba(255,250,255,.76),rgba(238,230,255,.72));-webkit-backdrop-filter:blur(18px) saturate(155%);backdrop-filter:blur(18px) saturate(155%);color:#3e246e;--b-tail:rgba(244,236,255,.84);--b-tail-bd:rgba(176,144,242,.66);}
.pet-bubble[data-surface="dark"],.pet-bubble[data-surface="glass-dark"]{--b-title:#d8c2ff;--b-close:#b7a4de;--b-close-hv:#fff;--b-close-hvbg:rgba(196,172,255,.16);--b-div:rgba(186,158,255,.24);--b-pool:#e8dcff;--b-nav-bd:rgba(196,170,255,.34);--b-nav-bg:rgba(255,255,255,.08);--b-nav-fg:#e4d8ff;--b-nav-hv:rgba(186,158,255,.24);--b-muted:#b9a8dc;--b-lbl:#d9ccf6;--b-pct:#e0ccff;--b-low:#fcd34d;--b-crit:#fda4af;--b-unk:#9c8ec0;--b-trk:rgba(154,126,226,.22);--b-trks:inset 0 1px 2px rgba(0,0,0,.38);--b-fill:linear-gradient(90deg,#8b8dff,#c490ff,#f5a8e8);--b-qtxt:#ede5ff;}
.pet-bubble[data-surface="dark"]{border-color:rgba(186,158,255,.52);background:radial-gradient(circle at 18% 18%,rgba(168,142,229,.24) 0,transparent 46%),linear-gradient(145deg,rgba(24,20,38,.97),rgba(16,13,28,.98));color:#f2ecff;box-shadow:inset 0 1px 0 rgba(236,224,255,.18),0 12px 30px rgba(4,2,14,.58);--b-tail:#1a152b;--b-tail-bd:rgba(186,158,255,.52);}
.pet-bubble[data-surface="glass-dark"]{border-color:rgba(196,170,255,.46);background:radial-gradient(circle at 16% 18%,rgba(188,158,255,.22) 0,transparent 44%),linear-gradient(145deg,rgba(26,21,42,.72),rgba(16,13,30,.68));-webkit-backdrop-filter:blur(18px) saturate(155%);backdrop-filter:blur(18px) saturate(155%);color:#f5f0ff;box-shadow:inset 0 1px 0 rgba(255,255,255,.24),0 12px 32px rgba(4,2,16,.5);--b-tail:rgba(24,19,40,.84);--b-tail-bd:rgba(196,170,255,.46);}
.pet-bubble:not([data-open="true"]){-webkit-backdrop-filter:none !important;backdrop-filter:none !important;}
.pet-bubble[data-tone="warning"]{border-color:rgba(242,178,76,.82);color:#8a5114;}
.pet-bubble[data-tone="error"]{border-color:rgba(235,112,152,.82);color:#8f2950;}
.pet-bubble[data-tone="thinking"]{border-color:rgba(144,136,248,.82);color:#44398c;}
.pet-bubble[data-surface="dark"][data-tone="warning"],.pet-bubble[data-surface="glass-dark"][data-tone="warning"]{border-color:rgba(251,191,36,.72);color:#fde68a;}
.pet-bubble[data-surface="dark"][data-tone="error"],.pet-bubble[data-surface="glass-dark"][data-tone="error"]{border-color:rgba(251,113,133,.72);color:#fecdd3;}
.pet-bubble[data-surface="dark"][data-tone="thinking"],.pet-bubble[data-surface="glass-dark"][data-tone="thinking"]{border-color:rgba(165,180,252,.68);color:#e0e7ff;}
.pet-bubble-head{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:calc(5px * var(--pet-bubble-scale));}
.pet-bubble-title{font-size:calc(11px * var(--pet-bubble-scale));font-weight:700;letter-spacing:.4px;color:var(--b-title);}
.pet-bubble-close{display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;width:calc(28px * var(--pet-bubble-scale));height:calc(28px * var(--pet-bubble-scale));margin:calc(-4px * var(--pet-bubble-scale)) calc(-4px * var(--pet-bubble-scale)) 0 0;border:0;background:rgba(138,108,210,.08);color:var(--b-close);font-size:calc(18px * var(--pet-bubble-scale));font-weight:600;line-height:1;padding:0;border-radius:50%;cursor:pointer;transition:background 140ms ease,color 140ms ease,transform 140ms ease;}
.pet-bubble-close:hover{background:var(--b-close-hvbg);color:var(--b-close-hv);transform:scale(1.06);}
.pet-quota{display:flex;flex-direction:column;gap:calc(5px * var(--pet-bubble-scale));margin-bottom:calc(7px * var(--pet-bubble-scale));padding-bottom:calc(7px * var(--pet-bubble-scale));border-bottom:1px dashed var(--b-div);}
.pet-quota-pool{display:flex;align-items:center;justify-content:space-between;gap:6px;}
.pet-quota-pool-name{font-size:calc(11.5px * var(--pet-bubble-scale));font-weight:700;color:var(--b-pool);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.pet-quota-nav{display:inline-flex;align-items:center;gap:4px;flex-shrink:0;}
.pet-quota-nav button{border:1px solid var(--b-nav-bd);background:var(--b-nav-bg);color:var(--b-nav-fg);font-size:calc(11px * var(--pet-bubble-scale));line-height:1;padding:1px 5px;border-radius:5px;cursor:pointer;}
.pet-quota-nav button:hover{background:var(--b-nav-hv);}
.pet-quota-page,.pet-quota-caption{font-size:calc(9.5px * var(--pet-bubble-scale));color:var(--b-muted);font-variant-numeric:tabular-nums;}
.pet-quota-caption:empty,.pet-quota-reset:empty,.pet-bubble-meta:empty{display:none;}
.pet-quota-row{display:flex;flex-direction:column;gap:calc(3px * var(--pet-bubble-scale));}
.pet-quota-label{display:flex;align-items:baseline;justify-content:space-between;gap:6px;font-size:calc(11px * var(--pet-bubble-scale));color:var(--b-lbl);}
.pet-quota-reset{flex:1;text-align:right;font-size:calc(9.5px * var(--pet-bubble-scale));color:var(--b-muted);font-variant-numeric:tabular-nums;white-space:nowrap;}
.pet-quota-pct{font-size:calc(12px * var(--pet-bubble-scale));font-weight:800;color:var(--b-pct);font-variant-numeric:tabular-nums;min-width:3em;text-align:right;}
.pet-quota-pct[data-level="low"]{color:var(--b-low);}.pet-quota-pct[data-level="critical"]{color:var(--b-crit);}.pet-quota-pct[data-level="unknown"]{color:var(--b-unk);}
.pet-quota-track{height:calc(7px * var(--pet-bubble-scale));width:100%;border-radius:999px;background:var(--b-trk);overflow:hidden;box-shadow:var(--b-trks);}
.pet-quota-fill{display:block;height:100%;width:0%;border-radius:inherit;background:var(--b-fill);transition:width 260ms ease-out;}
.pet-quota-track[data-level="low"] .pet-quota-fill{background:linear-gradient(90deg,#ecaa47,#ffd38b);}
.pet-quota-track[data-level="critical"] .pet-quota-fill{background:linear-gradient(90deg,#e56b88,#ffa2ac);}
.pet-quota-track[data-known="false"] .pet-quota-fill{width:100% !important;opacity:.55;background:repeating-linear-gradient(120deg,#b898ee 0,#b898ee 6px,#d7bbf8 6px,#d7bbf8 12px);}
.pet-bubble-text{font-size:calc(13px * var(--pet-bubble-scale));line-height:1.45;font-weight:600;word-break:break-word;}
.pet-bubble[data-mode="quota"] .pet-bubble-text{font-size:calc(12px * var(--pet-bubble-scale));color:var(--b-qtxt);}
.pet-bubble-meta{margin-top:calc(4px * var(--pet-bubble-scale));font-size:calc(10px * var(--pet-bubble-scale));color:var(--b-muted);font-variant-numeric:tabular-nums;}
@keyframes agy-pet-breath{0%,100%{transform:translateY(0) scale(1);}50%{transform:translateY(-2px) scale(1.006,1.012);}}
@keyframes agy-pet-ponder{0%,100%{transform:rotate(-1.1deg) translateY(0);}50%{transform:rotate(1.1deg) translateY(-2px);}}
@keyframes agy-pet-duang{0%,100%{transform:translateY(0) scale(1);}20%{transform:scale(1.04,.96);}45%{transform:translateY(-9px) scale(.98,1.035);}74%{transform:translateY(0) scale(1.018,.986);}}
@keyframes agy-pet-worry{0%,100%{transform:rotate(-.5deg);}50%{transform:rotate(.5deg) translateY(1.5px);}}
@keyframes agy-pet-rebound{0%{transform:scale(1.05,.92);}38%{transform:scale(.97,1.04);}68%{transform:scale(1.015,.99);}100%{transform:scale(1);}}
@keyframes agy-pet-nuzzle{0%,100%{transform:rotate(0);}25%{transform:rotate(-2.2deg) translateY(-2px);}70%{transform:rotate(2.2deg) translateY(-1px);}}
@keyframes agy-pet-float{0%,100%{transform:translateY(0);}50%{transform:translateY(-4px);}}
@keyframes agy-pet-particle{0%{opacity:0;transform:translate3d(0,6px,0) scale(.55);}22%{opacity:1;transform:translate3d(var(--dx,4px),-10px,0) scale(1.05);}100%{opacity:0;transform:translate3d(var(--dx2,8px),-34px,0) scale(.85);}}`;

  const stage = mk("div", "pet-stage", { "data-state": "idle", "data-facing": "right", "data-mirrored": "false" });
  const bubbleEl = mk("div", "pet-bubble", { role: "status", "aria-live": "polite", "data-open": "false", "data-mode": "quip" });
  const bubbleHead = mk("div", "pet-bubble-head");
  const bubbleTitle = mk("span", "pet-bubble-title", null, "✦ 喵言喵语 ✧");
  const bubbleClose = mk("button", "pet-bubble-close", { type: "button", "aria-label": "关闭气泡" }, "×");
  bubbleHead.append(bubbleTitle, bubbleClose);

  const quotaEl = mk("div", "pet-quota", { hidden: "" }); quotaEl.hidden = true;
  const quotaPoolRow = mk("div", "pet-quota-pool");
  const quotaPoolNameEl = mk("span", "pet-quota-pool-name", null, "Gemini Models");
  const quotaNavEl = mk("span", "pet-quota-nav", { hidden: "" }); quotaNavEl.hidden = true;
  const quotaPrevBtn = mk("button", "pet-quota-prev", { type: "button", "aria-label": "上一个模型池" }, "‹");
  const quotaPageEl = mk("span", "pet-quota-page", null, "1/1");
  const quotaNextBtn = mk("button", "pet-quota-next", { type: "button", "aria-label": "下一个模型池" }, "›");
  quotaNavEl.append(quotaPrevBtn, quotaPageEl, quotaNextBtn);
  quotaPoolRow.append(quotaPoolNameEl, quotaNavEl);

  function makeQuotaWindowRow(winKey, labelText) {
    const row = mk("div", "pet-quota-row"), label = mk("div", "pet-quota-label");
    const resetSpan = mk("span", "pet-quota-reset", { "data-win": winKey });
    const pctEl = mk("strong", "pet-quota-pct", { "data-win": winKey, "data-level": "unknown" }, "—");
    label.append(mk("span", null, null, labelText), resetSpan, pctEl);
    const track = mk("div", "pet-quota-track", { "data-win": winKey, "data-known": "false", "data-level": "unknown" });
    const fill = mk("span", "pet-quota-fill", { "data-win": winKey });
    track.append(fill); row.append(label, track);
    return { row, resetSpan, pctEl, track, fill };
  }
  const quota5h = makeQuotaWindowRow("5h", "5 小时"), quotaWeekly = makeQuotaWindowRow("weekly", "1 周");
  const quotaCaptionEl = mk("div", "pet-quota-caption");
  quotaEl.append(quotaPoolRow, quota5h.row, quotaWeekly.row, quotaCaptionEl);

  const bubbleTextEl = mk("div", "pet-bubble-text"), bubbleMetaEl = mk("div", "pet-bubble-meta");
  const bubbleTailEl = mk("div", "pet-bubble-tail", { "aria-hidden": "true" });
  for (const s of ["lg", "md", "sm"]) bubbleTailEl.append(mk("span", "pet-tail-dot pet-tail-dot--" + s));
  bubbleEl.append(bubbleHead, quotaEl, bubbleTextEl, bubbleMetaEl, bubbleTailEl);

  const hitEl = mk("div", "pet-hit", { role: "button", tabindex: "0", "aria-label": "星语猫娘桌宠" });
  const motionEl = mk("div", "pet-motion"), faceEl = mk("div", "pet-face");
  function makeFrameImg(cls, keyName) {
    const img = mk("img", "pet-frame pet-frame--" + cls, { alt: "", draggable: "false" });
    on(img, "load", () => {
      frameReady[keyName] = true; frameFailed[keyName] = false;
      if (keyName === "idle") { idleRetryCount = 0; stage.removeAttribute("data-fallback"); }
    });
    on(img, "error", () => {
      frameReady[keyName] = false; frameFailed[keyName] = true;
      if (keyName === "idle") {
        stage.setAttribute("data-fallback", "svg");
        if (idleRetryCount < 2 && cfg.assetBaseUrl && !destroyed) {
          idleRetryCount++; clearTimeout(idleRetryTimer);
          idleRetryTimer = setTimeout(() => { if (!destroyed && frameFailed.idle) loadCharacterAssets(true); }, 3000 * idleRetryCount);
        }
      }
    });
    return img;
  }
  const idleImg = makeFrameImg("idle", "idle"), blinkImg = makeFrameImg("blink", "blink");
  const proudImg = makeFrameImg("proud", "proud"), sadImg = makeFrameImg("sad", "sad");
  const fallbackEl = mk("div", "pet-fallback"); fallbackEl.innerHTML = FALLBACK_CAT_SVG;
  const thinkingDotsEl = mk("div", "pet-thinking-dots"); thinkingDotsEl.innerHTML = SVG_EFFECTS.thinking;
  const particlesEl = mk("div", "pet-particles");

  faceEl.append(idleImg, blinkImg, proudImg, sadImg, fallbackEl);
  motionEl.append(faceEl, thinkingDotsEl, particlesEl);
  hitEl.append(motionEl); stage.append(bubbleEl, hitEl); shadow.append(styleEl, stage);
  (doc.body || doc.documentElement).append(host);

  let loadedAssetBase = "", dialogueLoadedForBase = "";
  const getFetchFn = () => (typeof win.fetch === "function" ? win.fetch.bind(win) : typeof fetch === "function" ? fetch : null);

  function loadCharacterAssets(forceRetry) {
    if (!cfg.assetBaseUrl) { stage.setAttribute("data-fallback", "svg"); return; }
    if (!forceRetry && loadedAssetBase === cfg.assetBaseUrl) return;
    loadedAssetBase = cfg.assetBaseUrl;
    const suffix = forceRetry ? "&retry=" + idleRetryCount : "";
    idleImg.src = buildAssetUrl(cfg.assetBaseUrl, "pet", "idle.png") + suffix;
    blinkImg.src = buildAssetUrl(cfg.assetBaseUrl, "pet", "blink.png") + suffix;
    proudImg.src = buildAssetUrl(cfg.assetBaseUrl, "pet", "proud-v3.png") + suffix;
    sadImg.src = buildAssetUrl(cfg.assetBaseUrl, "pet", "sad-v3.png") + suffix;

    const fetchFn = getFetchFn();
    if (fetchFn && !cfg.dialogue && dialogueLoadedForBase !== cfg.assetBaseUrl) {
      dialogueLoadedForBase = cfg.assetBaseUrl;
      try {
        fetchFn(buildAssetUrl(cfg.assetBaseUrl, "dialogue", "zh-CN.json"))
          ?.then?.((res) => (res?.ok ? res.json() : null))
          ?.then?.((json) => { if (!destroyed && json) mergeDialogue(json); })
          ?.catch?.(() => {});
      } catch {}
    }
  }

  const effectiveState = () => transientState || persistentState;
  function syncVisualState() {
    stage.setAttribute("data-state", effectiveState());
    if (activeExpression && !frameFailed[activeExpression]) stage.setAttribute("data-expression", activeExpression);
    else stage.removeAttribute("data-expression");
    stage.setAttribute("data-blink", isBlinking && !activeExpression && !frameFailed.blink ? "true" : "false");
  }
  function syncSurfaceMode() {
    const next = detectSurfaceMode();
    currentSurfaceMode = next;
    stage.setAttribute("data-surface", next);
    bubbleEl.setAttribute("data-surface", next);
    return next;
  }
  function isZenModeActive() {
    if (!cfg.hideWhenZen) return false;
    try { return Boolean(doc.documentElement?.getAttribute?.("data-zen-mode") === "true" || doc.body?.classList?.contains?.("zen-mode") || doc.querySelector?.('[data-zen-mode="true"]')); } catch { return false; }
  }
  const syncVisibility = () => stage.setAttribute("data-hidden", !cfg.enabled || !visible || isZenModeActive() ? "true" : "false");

  function applyScaleAndAppearance() {
    const { width, scaleRatio } = petDimensions();
    const bScale = Number(clamp(scaleRatio, 1, 0.6, 1.6).toFixed(3));
    stage.style.setProperty("--pet-width", width + "px");
    stage.style.setProperty("--pet-scale", String(scaleRatio));
    stage.style.setProperty("--pet-bubble-scale", String(bScale));
    stage.style.setProperty("--pet-opacity", String(cfg.opacity / 100));
    stage.setAttribute("data-scale", String(cfg.scale));
    stage.setAttribute("data-bubble-scale", String(bScale));
    stage.setAttribute("data-reduced-motion", cfg.reducedMotion ? "true" : "false");
    syncSurfaceMode(); syncVisibility();
  }

  function applyPosition(animateSnap) {
    const { w } = viewportSize(), { width } = petDimensions(), c = clampPosition(posX, posY);
    posX = c.x; posY = c.y;
    if (animateSnap && !cfg.reducedMotion) {
      stage.setAttribute("data-snapping", "true");
      clearTimeout(snapTransitionTimer);
      snapTransitionTimer = setTimeout(() => stage.removeAttribute("data-snapping"), 340);
    } else stage.removeAttribute("data-snapping");

    stage.style.transform = `translate3d(${posX}px, ${posY}px, 0)`;
    stage.setAttribute("data-x", String(posX));
    stage.setAttribute("data-y", String(posY));
    stage.setAttribute("data-dock-side", dockedSide || "free");

    const centerX = posX + width / 2;
    const isLeft = dockedSide === "left" ? true : dockedSide === "right" ? false : centerX < w / 2;
    currentFacing = isLeft ? "left" : "right";
    currentMirrored = isLeft;
    stage.setAttribute("data-facing", currentFacing);
    stage.setAttribute("data-mirrored", isLeft ? "true" : "false");
    faceEl.style.transform = isLeft ? "rotateY(180deg)" : "none";
    thinkingDotsEl.style.left = isLeft ? "1%" : "auto";
    thinkingDotsEl.style.right = isLeft ? "auto" : "1%";
    thinkingDotsEl.setAttribute("data-side", currentFacing);
    thinkingDotsEl.setAttribute("data-tail-dir", isLeft ? "down-right" : "down-left");
    thinkingDotsEl.setAttribute("data-flipped", isLeft ? "true" : "false");
    stage.setAttribute("data-align", centerX > w * 0.66 ? "right" : centerX < w * 0.34 ? "left" : "center");
    stage.setAttribute("data-vpos", posY < 160 ? "below" : "above");
  }

  function spawnParticles(kind, count) {
    if (destroyed || paused || cfg.reducedMotion || !SVG_EFFECTS[kind]) return;
    const total = Math.max(1, Math.min(4, count || 1));
    for (let i = 0; i < total; i++) {
      const p = mk("span", "pet-particle");
      p.innerHTML = SVG_EFFECTS[kind];
      const dx = Math.round((Math.random() - 0.5) * 26);
      p.style.left = (22 + Math.round(Math.random() * 56)) + "%";
      p.style.top = (10 + Math.round(Math.random() * 34)) + "%";
      p.style.setProperty("--dx", dx + "px");
      p.style.setProperty("--dx2", Math.round(dx * 1.6) + "px");
      particlesEl.append(p);
      const pt = setTimeout(() => { particleTimers.delete(pt); try { p.remove?.(); } catch {} }, 1200);
      particleTimers.add(pt);
    }
  }

  function renderQuotaWindow(ui, wd, nowMs) {
    const val = wd && typeof wd.remaining === "number" ? wd.remaining : null, known = val !== null;
    const lv = !known ? "unknown" : val <= 15 ? "critical" : val <= 30 ? "low" : "normal";
    ui.pctEl.textContent = known ? Math.round(val) + "%" : "—";
    ui.pctEl.setAttribute("data-level", lv);
    ui.track.setAttribute("data-known", known ? "true" : "false");
    ui.track.setAttribute("data-level", lv);
    ui.fill.style.width = known ? val + "%" : "100%";
    ui.resetSpan.textContent = formatResetCountdown(wd?.resetAt, nowMs);
  }

  function renderQuotaPanel() {
    const groups = Array.isArray(latestQuota?.groups) ? latestQuota.groups : [], nowMs = Date.now();
    if (!groups.length) {
      quotaPoolNameEl.textContent = "Gemini Models";
      quotaNavEl.hidden = true; quotaNavEl.setAttribute("hidden", "");
      renderQuotaWindow(quota5h, null, nowMs); renderQuotaWindow(quotaWeekly, null, nowMs);
      quotaCaptionEl.textContent = quotaLoading ? "正在读取实时额度…" : cfg.sidecarBaseUrl ? "尚未读取到宿主额度" : "未连接本地遥测服务";
      return null;
    }
    quotaPoolIdx = ((quotaPoolIdx % groups.length) + groups.length) % groups.length;
    const g = groups[quotaPoolIdx];
    quotaPoolNameEl.textContent = g.name;
    if (groups.length > 1) { quotaNavEl.hidden = false; quotaNavEl.removeAttribute("hidden"); quotaPageEl.textContent = `${quotaPoolIdx + 1}/${groups.length}`; }
    else { quotaNavEl.hidden = true; quotaNavEl.setAttribute("hidden", ""); }
    renderQuotaWindow(quota5h, g.fiveHour, nowMs); renderQuotaWindow(quotaWeekly, g.weekly, nowMs);
    quotaCaptionEl.textContent = latestQuota.stale ? "上次缓存 · 待更新" : latestQuota.cached ? "上次读取缓存" : "实时额度 · 点点猫猫刷新";
    return g;
  }

  function closeBubble() { clearTimeout(bubbleTimer); bubbleTimer = null; bubbleOpen = false; bubbleEl.setAttribute("data-open", "false"); }
  function armBubbleAutoHide(ms) {
    clearTimeout(bubbleTimer); bubbleTimer = null;
    if (ms > 0 && !bubbleHover) bubbleTimer = setTimeout(() => { if (!bubbleHover) closeBubble(); }, ms);
  }

  function showBubble(text, opts) {
    if (destroyed || (!cfg.showBubbles && !opts?.force)) return;
    const mode = opts?.mode === "quota" ? "quota" : "quip";
    bubbleMode = mode; syncSurfaceMode();
    currentBubbleText = String(text || ""); currentBubbleMeta = String(opts?.meta || ""); currentBubbleTone = opts?.tone || "normal";
    bubbleEl.setAttribute("data-mode", mode);
    bubbleEl.setAttribute("data-tone", currentBubbleTone);
    bubbleTitle.textContent = opts?.title || (mode === "quota" ? "✦ 模型额度 ✧" : "✦ 喵言喵语 ✧");
    bubbleTextEl.textContent = currentBubbleText;
    bubbleMetaEl.textContent = currentBubbleMeta;
    if (mode === "quota") { quotaEl.hidden = false; quotaEl.removeAttribute("hidden"); renderQuotaPanel(); }
    else { quotaEl.hidden = true; quotaEl.setAttribute("hidden", ""); }
    bubbleOpen = true; bubbleEl.setAttribute("data-open", "true");
    armBubbleAutoHide(typeof opts?.durationMs === "number" ? opts.durationMs : mode === "quota" ? 6500 : 4600);
  }

  async function fetchQuotaSnapshot(forceRefresh) {
    const fetchFn = getFetchFn();
    if (destroyed || !cfg.sidecarBaseUrl || !fetchFn) return latestQuota;
    if (!forceRefresh && latestQuota?.groups?.length && Date.now() - quotaFetchedAt < 12000) return latestQuota;
    quotaLoading = true;
    if (bubbleOpen && bubbleMode === "quota") renderQuotaPanel();
    let nextQuota = null;
    for (const ep of ["/api/maomao/quota", "/api/maomao/telemetry"]) {
      try {
        const res = await fetchFn(buildApiUrl(cfg, ep), { cache: "no-store" });
        if (res?.ok) { const parsed = normalizeQuotaSnapshot(await res.json()); if (parsed?.groups?.length) { nextQuota = parsed; break; } }
      } catch {}
    }
    quotaLoading = false;
    if (destroyed) return latestQuota;
    if (nextQuota) { latestQuota = nextQuota; quotaFetchedAt = Date.now(); }
    if (bubbleOpen && bubbleMode === "quota") renderQuotaPanel();
    return latestQuota;
  }

  const isLatestQuotaLow = () => Boolean(latestQuota?.groups?.some((g) => (typeof g.fiveHour?.remaining === "number" && g.fiveHour.remaining <= 15) || (typeof g.weekly?.remaining === "number" && g.weekly.remaining <= 15)));

  function showQuota(opts) {
    if (destroyed) return null;
    const o = opts && typeof opts === "object" ? opts : {};
    const low = isLatestQuotaLow();
    const quip = typeof o.text === "string" && o.text ? o.text : pickLine(o.quipKind || (low ? "warning" : "idle"));
    showBubble(quip, { mode: "quota", tone: o.tone || (low ? "warning" : "normal"), title: o.title || "✦ 模型额度 ✧", meta: o.meta || "", durationMs: typeof o.durationMs === "number" ? o.durationMs : 6500, force: o.force !== false });
    if (cfg.sidecarBaseUrl) fetchQuotaSnapshot(Boolean(o.refresh)).catch(() => {});
    return { mode: "quota", text: quip, quota: latestQuota };
  }

  function setTransient(st, ms) {
    clearTimeout(transientTimer); transientTimer = null; transientState = st; syncVisualState();
    if (ms > 0) transientTimer = setTimeout(() => { transientState = null; syncVisualState(); }, ms);
  }
  function setExpression(expr, ms) {
    clearTimeout(expressionTimer); expressionTimer = null; activeExpression = expr || null; syncVisualState();
    if (expr && ms > 0) expressionTimer = setTimeout(() => { activeExpression = null; syncVisualState(); }, ms);
  }

  function triggerQuip(kind, opts) {
    if (destroyed) return null;
    const o = opts && typeof opts === "object" ? opts : {};
    const k = typeof kind === "string" && kind ? kind : "idle";
    if (k === "quota") { spawnParticles("sparkle", 1); return showQuota(o); }
    const rk = k === "random" ? (Math.random() < 0.5 ? "idle" : "proud") : k;
    const text = typeof o.text === "string" && o.text ? o.text : pickLine(rk);
    let tone = o.tone || "normal", expr = o.expression || null, effect = o.effect || null;
    if (rk === "proud" || rk === "success") { expr = expr || "proud"; effect = effect || "sparkle"; setTransient("success", 680); }
    else if (rk === "sad" || rk === "crying" || rk === "error" || rk === "warning") { expr = expr || "sad"; effect = effect || "teardrop"; tone = rk === "error" ? "error" : "warning"; }
    else if (rk === "thinking") tone = "thinking";
    else if (rk === "petting") { effect = effect || "heart"; setTransient("petting", 1400); }
    else effect = effect || (Math.random() < 0.5 ? "sparkle" : "heart");
    if (expr) setExpression(expr, o.expressionMs || 3400);
    if (effect) spawnParticles(effect, rk === "petting" ? 3 : 2);
    showBubble(text, { mode: o.showQuota ? "quota" : "quip", tone, meta: o.meta || "", title: o.title, durationMs: typeof o.durationMs === "number" ? o.durationMs : 4600, force: o.force !== false });
    return { kind: rk, text, expression: activeExpression, tone };
  }

  function clearBlinkTimers() {
    clearTimeout(blinkTimer); clearTimeout(blinkOffTimer); blinkTimer = blinkOffTimer = null;
    if (isBlinking) { isBlinking = false; syncVisualState(); }
  }
  function scheduleBlink() {
    clearBlinkTimers();
    if (destroyed || paused || cfg.reducedMotion || !cfg.enabled) return;
    blinkTimer = setTimeout(() => {
      if (destroyed || paused) return;
      if (!activeExpression && !frameFailed.blink && (effectiveState() === "idle" || effectiveState() === "thinking")) {
        isBlinking = true; syncVisualState();
        blinkOffTimer = setTimeout(() => { isBlinking = false; syncVisualState(); scheduleBlink(); }, 135);
      } else scheduleBlink();
    }, 2800 + Math.floor(Math.random() * 3400));
  }

  // Drag & Click (window drag listeners bound ONLY during active drag!)
  let dragCtx = null, clickStreak = 0, lastClickAt = 0, hoverStrokeCount = 0, lastHoverAt = 0, lastPettingAt = 0;
  let winDragBound = false;

  on(bubbleClose, "click", (e) => { e.stopPropagation?.(); closeBubble(); });
  on(bubbleEl, "click", (e) => {
    const btn = e?.target?.closest?.("button");
    if (btn && !btn.classList?.contains?.("pet-bubble-close")) return;
    e.stopPropagation?.(); closeBubble();
  });
  on(quotaPrevBtn, "click", (e) => { e.stopPropagation?.(); quotaPoolIdx--; renderQuotaPanel(); armBubbleAutoHide(6500); });
  on(quotaNextBtn, "click", (e) => { e.stopPropagation?.(); quotaPoolIdx++; renderQuotaPanel(); armBubbleAutoHide(6500); });
  on(bubbleEl, "pointerenter", () => { bubbleHover = true; clearTimeout(bubbleTimer); });
  on(bubbleEl, "pointerleave", () => { bubbleHover = false; if (bubbleOpen) armBubbleAutoHide(3200); });

  function handleDragMove(e) {
    if (!dragCtx) return;
    const dx = (Number(e.clientX) || 0) - dragCtx.startClientX, dy = (Number(e.clientY) || 0) - dragCtx.startClientY;
    if (!dragCtx.moved && Math.hypot(dx, dy) > 6) { dragCtx.moved = true; dockedSide = ""; setTransient("dragged", 0); }
    if (dragCtx.moved) { posX = dragCtx.originX + dx; posY = dragCtx.originY + dy; applyPosition(false); }
  }
  const onWinDragMove = (e) => { if (dragCtx) handleDragMove(e); };
  const onWinDragUp = () => { if (dragCtx) finishPointer(false); };
  function bindWinDrag() { if (!winDragBound) { winDragBound = true; win.addEventListener?.("pointermove", onWinDragMove); win.addEventListener?.("pointerup", onWinDragUp); } }
  function unbindWinDrag() { if (winDragBound) { winDragBound = false; win.removeEventListener?.("pointermove", onWinDragMove); win.removeEventListener?.("pointerup", onWinDragUp); } }

  on(hitEl, "pointerdown", (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault?.();
    dragCtx = { pointerId: e.pointerId, startClientX: Number(e.clientX) || 0, startClientY: Number(e.clientY) || 0, originX: posX, originY: posY, moved: false };
    try { hitEl.setPointerCapture?.(e.pointerId); } catch {}
    bindWinDrag();
    stage.setAttribute("data-pressed", "true");
    setTransient("pressed", 0);
    playSound("press");
  });

  on(hitEl, "pointermove", (e) => {
    if (dragCtx) { handleDragMove(e); return; }
    if (paused || persistentState === "thinking") return;
    const now = Date.now();
    hoverStrokeCount = now - lastHoverAt < 260 ? hoverStrokeCount + 1 : 1;
    lastHoverAt = now;
    if (hoverStrokeCount >= 14 && now - lastPettingAt > 12000) { hoverStrokeCount = 0; lastPettingAt = now; triggerQuip("petting", { force: false }); }
  });

  function finishPointer(canceled) {
    if (!dragCtx) return;
    const ctx = dragCtx; dragCtx = null;
    unbindWinDrag();
    try { if (ctx.pointerId !== undefined) hitEl.releasePointerCapture?.(ctx.pointerId); } catch {}
    stage.removeAttribute("data-pressed");
    playSound("release");
    setTransient("release", 520);
    if (ctx.moved) {
      let snapped = false;
      if (cfg.snap && (cfg.dock === "right" || cfg.dock === "left")) {
        const { w, h } = viewportSize(), { width, height } = petDimensions();
        const y = Math.max(EDGE_MARGIN, h - height - BOTTOM_MARGIN);
        const dL = Math.hypot(posX - EDGE_MARGIN, posY - y), rX = Math.max(EDGE_MARGIN, w - width - EDGE_MARGIN), dR = Math.hypot(posX - rX, posY - y);
        if (dL <= SNAP_RADIUS && dL <= dR) { posX = EDGE_MARGIN; posY = y; dockedSide = "left"; snapped = true; }
        else if (dR <= SNAP_RADIUS) { posX = rX; posY = y; dockedSide = "right"; snapped = true; }
        else dockedSide = "";
      } else dockedSide = "";
      applyPosition(snapped); savePosition();
      return;
    }
    if (canceled) return;
    const now = Date.now();
    clickStreak = now - lastClickAt <= 2200 ? clickStreak + 1 : 1;
    lastClickAt = now;
    if (clickStreak >= 4) { clickStreak = 0; setTransient("petting", 1400); spawnParticles("heart", 3); showQuota({ quipKind: "petting", force: false }); return; }
    let quipKind = isLatestQuotaLow() ? "warning" : "idle";
    if (Math.random() < cfg.quipProbability) {
      const isProud = Math.random() < 0.6;
      setExpression(isProud ? "proud" : "sad", 3200);
      spawnParticles(isProud ? "sparkle" : "teardrop", 2);
      quipKind = isProud ? "proud" : "crying";
    } else spawnParticles("sparkle", 1);
    showQuota({ quipKind, force: false });
  }

  on(hitEl, "pointerup", () => finishPointer(false));
  on(hitEl, "pointercancel", () => finishPointer(true));
  on(hitEl, "lostpointercapture", () => finishPointer(true));
  on(hitEl, "keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault?.(); playSound("press"); setTransient("release", 520); showQuota({ force: false }); } });

  // Conversation State & Lightweight Telemetry Polling
  let agentRunning = false, runningStartedAt = 0, lastWarningAt = 0, lastTelemetryRounds = -1;
  const isVisibleCtrl = (el) => Boolean(el && !el.disabled && el.getAttribute?.("aria-hidden") !== "true" && el.getAttribute?.("hidden") == null && el.style?.display !== "none" && el.style?.visibility !== "hidden");
  function detectAgentRunning() {
    try {
      const footer = doc.querySelector?.('.agy-composer-footer, [data-testid="input-box-bottom-toolbar"]');
      const scope = footer || doc;
      const firstHit = scope.querySelector?.('[data-testid*="stop"], [data-testid*="cancel"]');
      if (firstHit && isVisibleCtrl(firstHit)) return true;
      if (footer) { const dh = doc.querySelector?.('[data-testid*="stop"], [data-testid*="cancel"]'); if (dh && isVisibleCtrl(dh)) return true; }
      if (firstHit) { for (const el of scope.querySelectorAll?.('[data-testid*="stop"], [data-testid*="cancel"]') || []) if (isVisibleCtrl(el)) return true; }
    } catch {}
    return false;
  }
  const fmtTok = (n) => { const v = Number(n); return !Number.isFinite(v) || v <= 0 ? "" : v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : v >= 1e3 ? (v / 1e3).toFixed(1) + "k" : String(Math.round(v)); };

  function handleTelemetryPayload(raw, justFinished) {
    if (destroyed || !raw || typeof raw !== "object") return;
    const data = raw.telemetry && typeof raw.telemetry === "object" ? raw.telemetry : raw;
    const parsedQuota = normalizeQuotaSnapshot(raw.quota || raw.quotas || data.quota || data.quotas);
    if (parsedQuota?.groups?.length) {
      latestQuota = parsedQuota; quotaFetchedAt = Date.now();
      if (bubbleOpen && bubbleMode === "quota") renderQuotaPanel();
    }
    const rounds = Number(data.rounds), outTok = Number(data.outputTokens) || Number(data.totalTokens) || 0, tps = Number(data.tps || data.latestTps) || 0;
    let lowLabel = "";
    if (parsedQuota?.groups?.length) {
      for (const g of parsedQuota.groups) {
        if (typeof g.fiveHour?.remaining === "number" && g.fiveHour.remaining <= 15) { lowLabel = `${g.name} 5h 剩余 ${Math.round(g.fiveHour.remaining)}%`; break; }
        if (typeof g.weekly?.remaining === "number" && g.weekly.remaining <= 15) { lowLabel = `${g.name} 周剩余 ${Math.round(g.weekly.remaining)}%`; break; }
      }
    } else if (data.quotaLow) lowLabel = typeof data.quotaLow === "string" ? data.quotaLow : "剩余额度偏低";

    const now = Date.now();
    if ((data.error || data.hasError) && now - lastWarningAt > 30000) {
      lastWarningAt = now; persistentState = "error"; syncVisualState();
      triggerQuip("error", { meta: typeof data.error === "string" ? data.error.slice(0, 48) : "请检查最新报错", force: false }); return;
    }
    if (lowLabel && now - lastWarningAt > 60000) {
      lastWarningAt = now; persistentState = "warning"; syncVisualState();
      triggerQuip("warning", { meta: lowLabel, force: false }); return;
    }
    if (justFinished || (Number.isFinite(rounds) && rounds > lastTelemetryRounds && lastTelemetryRounds >= 0)) {
      const parts = [];
      const ts = fmtTok(outTok); if (ts) parts.push("Token " + ts);
      if (tps > 0) parts.push(tps.toFixed(1) + " tok/s");
      if (justFinished && runningStartedAt > 0) parts.push("耗时 " + Math.max(0.1, (now - runningStartedAt) / 1000).toFixed(1) + "s");
      if (parts.length && persistentState !== "thinking") triggerQuip("proud", { meta: parts.join(" · "), durationMs: 5200, force: false });
    }
    if (Number.isFinite(rounds)) lastTelemetryRounds = rounds;
  }

  function fetchTelemetryOnce(justFinished) {
    const fetchFn = getFetchFn(), url = buildApiUrl(cfg, "/api/maomao/telemetry");
    if (destroyed || paused || !cfg.enabled || !url || !fetchFn) return;
    try { fetchFn(url, { cache: "no-store" })?.then?.((r) => (r?.ok ? r.json() : null))?.then?.((j) => handleTelemetryPayload(j, justFinished))?.catch?.(() => {}); } catch {}
  }
  function scheduleTelemetryPolling() {
    clearInterval(telemetryTimer); telemetryTimer = null;
    if (!destroyed && !paused && cfg.enabled && cfg.sidecarBaseUrl) telemetryTimer = setInterval(() => fetchTelemetryOnce(false), cfg.telemetryPollMs);
  }

  function checkHostState() {
    if (destroyed || paused || !cfg.enabled) return;
    syncVisibility();
    const running = detectAgentRunning();
    if (running && !agentRunning) {
      agentRunning = true; runningStartedAt = Date.now(); persistentState = "thinking"; activeExpression = null; syncVisualState();
      if (cfg.showBubbles) showBubble("思考中…", { mode: "quip", tone: "thinking", durationMs: 0, force: false });
    } else if (!running && agentRunning) {
      const elapsedSec = runningStartedAt > 0 ? Math.max(0.1, (Date.now() - runningStartedAt) / 1000) : 0;
      agentRunning = false; persistentState = "idle"; syncVisualState();
      triggerQuip("proud", { meta: elapsedSec >= 0.5 ? `耗时 ${elapsedSec.toFixed(1)}s` : "", durationMs: 4800, force: false });
      if (cfg.sidecarBaseUrl) fetchTelemetryOnce(true);
    }
  }

  function updatePausedState() {
    const nextPaused = Boolean(docHidden || !windowFocused || !cfg.enabled);
    if (nextPaused === paused) return;
    paused = nextPaused;
    stage.setAttribute("data-paused", paused ? "true" : "false");
    if (paused) { clearBlinkTimers(); clearInterval(telemetryTimer); telemetryTimer = null; clearTimeout(obsDebounceTimer); obsDebounceTimer = null; finishPointer(true); }
    else { scheduleBlink(); scheduleTelemetryPolling(); checkHostState(); }
  }

  on(doc, "visibilitychange", () => { docHidden = Boolean(doc.hidden); updatePausedState(); });
  on(win, "blur", () => { windowFocused = false; updatePausedState(); });
  on(win, "focus", () => { windowFocused = true; docHidden = Boolean(doc.hidden); updatePausedState(); });
  on(win, "resize", () => {
    if (destroyed) return;
    if (cfg.snap && (dockedSide === "right" || dockedSide === "left")) { const d = defaultPositionForDock(dockedSide); posX = d.x; posY = d.y; }
    applyPosition(false); savePosition();
  });

  // Subtree MO watches childList ONLY (NEVER attributes:true on body subtree!)
  const IGNORE_MUT_SEL = '[data-lexical-editor="true"], [contenteditable="true"], textarea, input, [data-testid="agent-response"], .monaco-editor, .cm-editor, .xterm, #agy-maomao-pet-root';
  const MutObs = typeof win.MutationObserver === "function" ? win.MutationObserver : typeof MutationObserver === "function" ? MutationObserver : null;
  if (MutObs && doc.body) {
    mutObserver = new MutObs((records) => {
      if (destroyed || paused || !cfg.enabled) return;
      if (Array.isArray(records) && records.length > 0) {
        let relevant = false;
        for (let i = 0; i < records.length; i++) {
          const rec = records[i];
          if (!rec || rec.type === "characterData") continue;
          const el = rec.target?.nodeType === 1 ? rec.target : rec.target?.parentElement;
          if (!el?.closest?.(IGNORE_MUT_SEL)) { relevant = true; break; }
        }
        if (!relevant) return;
      }
      if (obsDebounceTimer) return;
      obsDebounceTimer = setTimeout(() => { obsDebounceTimer = null; checkHostState(); }, 450);
    });
    try { mutObserver.observe(doc.body, { childList: true, subtree: true }); } catch {}
  }
  if (MutObs) {
    themeObserver = new MutObs(() => { if (!destroyed) { syncSurfaceMode(); syncVisibility(); } });
    try {
      if (doc.documentElement) themeObserver.observe(doc.documentElement, { attributes: true, attributeFilter: ["class", "data-theme", "data-zen-mode"] });
      if (doc.body) themeObserver.observe(doc.body, { attributes: true, attributeFilter: ["class", "data-theme", "data-zen-mode"] });
    } catch {}
  }
  try { const mq = win.matchMedia?.("(prefers-color-scheme: dark)"); if (mq?.addEventListener) on(mq, "change", () => { if (!destroyed) syncSurfaceMode(); }); } catch {}

  function update(nextRaw) {
    if (destroyed) return status();
    const prevDock = cfg.dock, prevSnap = cfg.snap, prevShowBubbles = cfg.showBubbles;
    cfg = normalizeConfig(nextRaw, cfg);
    if (cfg.dialogue) mergeDialogue(cfg.dialogue);
    if (!cfg.soundEnabled || cfg.volume <= 0) stopAudio();
    if (!cfg.showBubbles && prevShowBubbles) closeBubble();
    loadCharacterAssets(false); applyScaleAndAppearance();
    if (cfg.dock !== prevDock && (cfg.dock === "left" || cfg.dock === "right")) {
      const t = defaultPositionForDock(cfg.dock); posX = t.x; posY = t.y; dockedSide = cfg.snap ? t.dockedSide : "";
      applyPosition(true); savePosition();
    } else if (!prevSnap && cfg.snap && cfg.dock !== "free") {
      const { w } = viewportSize(), { width } = petDimensions();
      const t = defaultPositionForDock(posX + width / 2 < w / 2 ? "left" : "right");
      posX = t.x; posY = t.y; dockedSide = t.dockedSide; applyPosition(true); savePosition();
    } else if (!cfg.snap || cfg.dock === "free") {
      dockedSide = ""; applyPosition(false); if (prevSnap !== cfg.snap) savePosition();
    } else applyPosition(false);
    updatePausedState();
    if (!paused) { scheduleBlink(); scheduleTelemetryPolling(); }
    api.lastSeen = Date.now();
    return status();
  }

  function setPosition(x, y, opts) {
    if (destroyed) return { x: posX, y: posY };
    posX = Number(x) || 0; posY = Number(y) || 0;
    if (opts && "dockedSide" in opts) dockedSide = opts.dockedSide || "";
    applyPosition(Boolean(opts?.animate));
    if (!opts || opts.persist !== false) savePosition();
    return { x: posX, y: posY, dockedSide };
  }

  function status() {
    const { width, height, scaleRatio } = petDimensions();
    return {
      applied: !destroyed && Boolean(host.isConnected), enabled: cfg.enabled, rev: PET_REV, owner: cfg.owner,
      state: effectiveState(), expression: activeExpression, paused, scale: cfg.scale,
      bubbleScale: Number(clamp(scaleRatio, 1, 0.6, 1.6).toFixed(3)), width, height, x: posX, y: posY,
      dock: cfg.dock, dockedSide, snap: cfg.snap, facing: currentFacing, mirrored: currentMirrored,
      surfaceMode: currentSurfaceMode, bubbleOpen, bubbleMode, bubbleText: currentBubbleText,
      bubbleMeta: currentBubbleMeta, bubbleTone: currentBubbleTone, quota: latestQuota,
      soundEnabled: cfg.soundEnabled, soundPack: cfg.soundPack, volume: cfg.volume,
      fallbackSvg: stage.getAttribute("data-fallback") === "svg",
    };
  }

  function destroy() {
    if (destroyed) return { removed: true };
    destroyed = true;
    clearBlinkTimers();
    clearTimeout(bubbleTimer); clearTimeout(expressionTimer); clearTimeout(transientTimer);
    clearInterval(telemetryTimer); clearTimeout(obsDebounceTimer); clearTimeout(idleRetryTimer); clearTimeout(snapTransitionTimer);
    for (const pt of particleTimers) clearTimeout(pt);
    particleTimers.clear();
    bubbleTimer = expressionTimer = transientTimer = telemetryTimer = obsDebounceTimer = idleRetryTimer = snapTransitionTimer = null;
    try { mutObserver?.disconnect(); } catch {} mutObserver = null;
    try { themeObserver?.disconnect(); } catch {} themeObserver = null;
    unbindWinDrag(); stopAudio(); audioPool.clear();
    for (const off of cleanups) { try { off(); } catch {} }
    cleanups.length = 0;
    try { host.remove?.(); } catch {}
    if (win[GLOBAL_KEY] === api) delete win[GLOBAL_KEY];
    return { removed: true };
  }

  const api = { rev: PET_REV, owner: cfg.owner, lastSeen: Date.now(), touch() { api.lastSeen = Date.now(); return true; }, update, triggerQuip, showQuota, setPosition, status, destroy };
  win[GLOBAL_KEY] = api;
  loadCharacterAssets(false); applyScaleAndAppearance(); applyPosition(false); syncVisualState(); updatePausedState();
  if (!paused) { scheduleBlink(); scheduleTelemetryPolling(); checkHostState(); }
  return status();
}

module.exports = { installEmbeddedPet, EMBEDDED_PET_REV, EMBEDDED_PET_GLOBAL_KEY, EMBEDDED_PET_ASSETS };
