// MIT License — Clean-room embedded desktop companion module for Antigravity Star Suite.
// Adapted from upstream Monokumakuki/Antigravity-Star-Suite v0.2.20 (MIT) & Leo-luxy/agy-quota-monitor chart (MIT).
// Serialized into the Antigravity host window via CDP (Function.prototype.toString()).
// MUST remain 100% self-contained inside installEmbeddedPet (no external requires or closures).

const EMBEDDED_PET_REV = 9;
const EMBEDDED_PET_GLOBAL_KEY = "__agyMaomaoPet";

const EMBEDDED_PET_ASSETS = {
  pet: ["idle.png", "blink.png", "proud-v3.png", "sad-v3.png", "bite-soft.png", "hiss-soft.png"],
  effects: ["bubble-star.png", "bubble-mini-gemini-seated.png", "click-star-candy.png", "gemini-cue-tail.png"],
  stickers: [
    "budget.png", "hug.png", "idea.png", "kiss.png", "laugh.png",
    "melt.png", "orbit.png", "question.png", "salute.png", "yawn.png",
  ],
  audio: [
    "original-press.wav", "original-release.wav",
    "bubble-pop-press.wav", "bubble-pop-release.wav",
    "wood-tap-press.wav", "wood-tap-release.wav",
    "interaction-press.wav", "interaction-release.wav",
  ],
  dialogue: ["zh-CN.json"],
};

function installEmbeddedPet(rawConfig) {
  const GLOBAL_KEY = "__agyMaomaoPet", PET_REV = 9, ROOT_ID = "agy-maomao-pet-root";
  const STORAGE_KEY = "agy.maomao.pet.pos.v1";
  const PAGE_STORAGE_KEY = "agy.maomao.pet.page.v1";
  const EDGE_MARGIN = 0, BOTTOM_MARGIN = 0, SNAP_RADIUS = 120, BASE_PET_WIDTH = 176, PET_ASPECT = 1146 / 1372;
  const BUBBLE_PAGES = ["quota", "talk", "today", "latest", "cache"];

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
      "我才不是美版豆包，哼！",
      "才、才不是特意陪你的！",
      "“10块钱一年”？本喵才不便宜！",
      "Token 可以省，夸夸不能省",
      "哈气！！",
      "嘴上说随便，Prompt 倒是写了八百字",
      "上下文那么长，留两行夸夸本喵怎么啦",
      "本喵没摸鱼，只是在进行低功耗推理",
      "极其极其喵",
      "别催，在长脑子了",
      "又走完一步啦，夸本喵！",
      "省着点用Token！才不是怕你不够",
      "只准摸一下……再一下也行",
      "轻点拎，呆毛要乱了！",
      "本喵的弹性，满分",
      "才、才没哭！眼睛在散热！",
      "笑到尾巴打结了，才没有笑你",
      "夸夸签收了，下次记得加急",
      "你最好真的只改一行",
      "星星抱着呢，你也可以排个队",
      "省电模式启动，有夸夸再唤醒",
      "本喵刚想出来一颗星球，你接住",
      "本喵化了，麻烦用勺子捞一下",
      "预算够的话，本喵可以再认真一点点",
      "收到！现在去办，才不是迫不及待",
      "本喵去捞灵感了，帮我抓住尾巴",
    ],
    thinking: ["别催，在长脑子了"],
    success: ["又走完一步啦，夸本喵！"],
    warning: ["省着点用Token！才不是怕你不够"],
    error: ["才、才没哭！眼睛在散热！"],
    offline: ["本喵没摸鱼，只是在进行低功耗推理"],
    unknown: ["别催，在长脑子了"],
    petting: ["只准摸一下……再一下也行"],
    dragged: ["轻点拎，呆毛要乱了！"],
    pressed: ["轻点拎，呆毛要乱了！"],
    release: ["本喵的弹性，满分"],
    proud: ["Token 可以省，夸夸不能省", "极其极其喵", "又走完一步啦，夸本喵！"],
    crying: ["才、才没哭！眼睛在散热！"],
  };

  const DEFAULT_REACTIONS = {
    "我才不是美版豆包，哼！": "bite",
    "才、才不是特意陪你的！": "shy",
    "“10块钱一年”？本喵才不便宜！": "price",
    "Token 可以省，夸夸不能省": "praise",
    "哈气！！": "hiss",
    "嘴上说随便，Prompt 倒是写了八百字": "scroll",
    "上下文那么长，留两行夸夸本喵怎么啦": "context",
    "本喵没摸鱼，只是在进行低功耗推理": "sleepy",
    "极其极其喵": "meow",
    "别催，在长脑子了": "thinking",
    "又走完一步啦，夸本喵！": "win",
    "省着点用Token！才不是怕你不够": "saving",
    "只准摸一下……再一下也行": "pet",
    "轻点拎，呆毛要乱了！": "tuft",
    "本喵的弹性，满分": "bounce",
    "才、才没哭！眼睛在散热！": "crying",
    "笑到尾巴打结了，才没有笑你": "sticker-laugh",
    "夸夸签收了，下次记得加急": "sticker-kiss",
    "你最好真的只改一行": "sticker-question",
    "星星抱着呢，你也可以排个队": "sticker-hug",
    "省电模式启动，有夸夸再唤醒": "sticker-yawn",
    "本喵刚想出来一颗星球，你接住": "sticker-idea",
    "本喵化了，麻烦用勺子捞一下": "sticker-melt",
    "预算够的话，本喵可以再认真一点点": "sticker-budget",
    "收到！现在去办，才不是迫不及待": "sticker-salute",
    "本喵去捞灵感了，帮我抓住尾巴": "sticker-orbit",
  };

  const VALID_STICKERS = new Set([
    "budget", "hug", "idea", "kiss", "laugh",
    "melt", "orbit", "question", "salute", "yawn",
  ]);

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
  function buildApiUrl(c, p, extraParams) {
    if (!c.sidecarBaseUrl) return "";
    const q = [];
    if (c.sidecarToken) q.push("token=" + encodeURIComponent(c.sidecarToken));
    if (extraParams && typeof extraParams === "object") {
      for (const k of Object.keys(extraParams)) {
        if (extraParams[k] !== undefined && extraParams[k] !== null && extraParams[k] !== "") {
          q.push(encodeURIComponent(k) + "=" + encodeURIComponent(String(extraParams[k])));
        }
      }
    }
    return c.sidecarBaseUrl + p + (q.length ? "?" + q.join("&") : "");
  }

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
  const compactNum = (v) => {
    if (typeof v !== "number" || !Number.isFinite(v)) return "—";
    try { return new Intl.NumberFormat("zh-CN", { notation: "compact", maximumFractionDigits: 1 }).format(v); }
    catch {
      if (v >= 1e8) return (v / 1e8).toFixed(1) + "亿";
      if (v >= 1e4) return (v / 1e4).toFixed(1) + "万";
      return String(Math.round(v));
    }
  };
  const fmtInt = (v) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v).toLocaleString() : "—");
  const fmtTokShort = (n) => {
    if (typeof n !== "number" || !Number.isFinite(n) || n < 0) return "--";
    if (n < 1000) return String(Math.round(n));
    if (n < 1e6) return (n / 1000).toFixed(1) + "k";
    return (n / 1e6).toFixed(2) + "M";
  };
  const escHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Adapted from Leo-luxy/agy-quota-monitor (MIT) — monotone cubic spline + 15-day stacked bar chart
  function buildMonotoneSplinePath(pts) {
    const n = pts.length;
    if (n < 2) return "";
    const dx = new Array(n - 1), secants = new Array(n - 1);
    for (let i = 0; i < n - 1; i++) {
      dx[i] = pts[i + 1].x - pts[i].x;
      secants[i] = dx[i] !== 0 ? (pts[i + 1].y - pts[i].y) / dx[i] : 0;
    }
    const m = new Array(n);
    m[0] = secants[0];
    m[n - 1] = secants[n - 2];
    for (let i = 1; i < n - 1; i++) {
      m[i] = secants[i - 1] === 0 || secants[i] === 0 || (secants[i - 1] > 0) !== (secants[i] > 0)
        ? 0
        : (secants[i - 1] + secants[i]) / 2;
    }
    for (let i = 0; i < n - 1; i++) {
      const s = secants[i];
      if (s === 0) { m[i] = 0; m[i + 1] = 0; continue; }
      const alpha = m[i] / s, beta = m[i + 1] / s, sq = alpha * alpha + beta * beta;
      if (sq > 9) { const tau = 3 / Math.sqrt(sq); m[i] = tau * alpha * s; m[i + 1] = tau * beta * s; }
    }
    const cmds = ["M" + pts[0].x.toFixed(1) + "," + pts[0].y.toFixed(1)];
    for (let i = 0; i < n - 1; i++) {
      const h = dx[i] / 3;
      cmds.push(
        "C" + (pts[i].x + h).toFixed(1) + "," + (pts[i].y + m[i] * h).toFixed(1) +
        " " + (pts[i + 1].x - h).toFixed(1) + "," + (pts[i + 1].y - m[i + 1] * h).toFixed(1) +
        " " + pts[i + 1].x.toFixed(1) + "," + pts[i + 1].y.toFixed(1)
      );
    }
    return cmds.join(" ");
  }

  function renderDailyTokenChart(activity) {
    const days = Array.isArray(activity?.last15Days) ? activity.last15Days : [];
    const total15 = Number(activity?.last15TotalTokens || 0);
    const max15 = Math.max(1, Number(activity?.last15MaxTokens || 0));
    const W = 360, H = 76, padTop = 9, padBot = 3, usableH = H - padTop - padBot;
    const count = Math.max(days.length, 15);
    const slotW = W / count, barW = Math.max(8, Math.min(16, slotW - 5));
    const trendPts = [];

    const bars = days.map((d, idx) => {
      const x = idx * slotW + (slotW - barW) / 2;
      if (!d.totalTokens) {
        trendPts.push({ x, y: H - padBot - 4 }, { x: x + barW, y: H - padBot - 4 });
        const tip = `${d.date}${d.isToday ? " (今天)" : ""}：无消耗记录`;
        return `<g><title>${escHtml(tip)}</title><rect x="${x.toFixed(1)}" y="${H - padBot - 2}" width="${barW.toFixed(1)}" height="2" rx="1" fill="var(--border-col)" opacity="0.55"/></g>`;
      }
      const totalH = Math.max(3, Math.round((d.totalTokens / max15) * usableH));
      const newH = d.newAndOutputTokens > 0 ? Math.max(2, Math.min(totalH, Math.round((d.newAndOutputTokens / max15) * usableH))) : 0;
      const cacheH = Math.max(0, totalH - newH);
      const topY = H - padBot - totalH, newY = H - padBot - newH;
      trendPts.push({ x: x - 1, y: topY - 3 }, { x: x + barW + 1, y: topY - 3 });
      const tip = `${d.date}${d.isToday ? " (今天)" : ""}：总计 ${fmtTokShort(d.totalTokens)}（新增+输出 ${fmtTokShort(d.newAndOutputTokens)} · 缓存读取 ${fmtTokShort(d.cacheRead)} · ${d.steps || 0}步/${d.conversations || 0}对话）`;
      const todayRing = d.isToday
        ? `<rect x="${(x - 1).toFixed(1)}" y="${(topY - 1).toFixed(1)}" width="${(barW + 2).toFixed(1)}" height="${totalH + 2}" rx="2.5" fill="none" stroke="var(--accent-col)" stroke-width="1" opacity="0.65"/>`
        : "";
      const cacheRect = cacheH > 0
        ? `<rect x="${x.toFixed(1)}" y="${topY.toFixed(1)}" width="${barW.toFixed(1)}" height="${cacheH}" rx="1.5" fill="var(--ok)" opacity="0.62"/>`
        : "";
      const newRect = newH > 0
        ? `<rect x="${x.toFixed(1)}" y="${newY.toFixed(1)}" width="${barW.toFixed(1)}" height="${newH}" rx="1.5" fill="var(--accent-col)" opacity="0.92"/>`
        : "";
      return `<g><title>${escHtml(tip)}</title>${cacheRect}${newRect}${todayRing}</g>`;
    }).join("");

    const trendPathD = activity?.last15MaxTokens > 0 && trendPts.length >= 2 ? buildMonotoneSplinePath(trendPts) : "";
    const trendPath = trendPathD
      ? `<path d="${trendPathD}" fill="none" stroke="var(--warn)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" opacity="0.92" pointer-events="none"/>`
      : "";
    const peakLine = activity?.last15MaxTokens > 0
      ? `<line x1="0" y1="${padTop}" x2="${W}" y2="${padTop}" stroke="var(--border-col)" stroke-width="0.9" stroke-dasharray="3 3"/>`
      : "";
    const metaSummary = activity?.last15MaxTokens > 0
      ? `共 ${fmtTokShort(total15)} · 峰值 ${fmtTokShort(activity.last15MaxTokens)}`
      : `共 ${fmtTokShort(total15)}`;
    const firstLbl = days[0]?.shortLabel || "";
    const midLbl = days[Math.floor(days.length / 2)]?.shortLabel || "";
    const lastLbl = days.length ? `今天 ${days[days.length - 1].shortLabel}` : "";

    return `<div class="telemetry-bar-card"><div class="telemetry-chart-head"><span class="telemetry-chart-title">近 15 天 Token</span><span class="telemetry-chart-meta">${escHtml(metaSummary)}</span><span class="telemetry-chart-legend"><span class="telemetry-legend-item"><i class="telemetry-legend-swatch" style="background:var(--accent-col)"></i>新增/输出</span><span class="telemetry-legend-item"><i class="telemetry-legend-swatch" style="background:var(--ok);opacity:0.75"></i>缓存读取</span><span class="telemetry-legend-item"><i class="telemetry-legend-line" style="background:var(--warn)"></i>趋势</span></span></div><svg class="telemetry-daily-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-label="过去 15 天每日 Token 消耗柱状图与趋势曲线">${peakLine}<line x1="0" y1="${H - padBot}" x2="${W}" y2="${H - padBot}" stroke="var(--border-col)" stroke-width="1"/>${bars}${trendPath}</svg><div class="telemetry-axis-row"><span>${escHtml(firstLbl)}</span><span>${escHtml(midLbl)}</span><span>${escHtml(lastLbl)}</span></div></div>`;
  }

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
  let persistentState = "idle", transientState = null, activeExpression = null, activeCue = null, isBlinking = false;
  let bubbleOpen = false, bubbleHover = false, bubbleFocus = false;
  let selectedPage = "quota";
  try {
    const savedPage = win.localStorage?.getItem?.(PAGE_STORAGE_KEY);
    if (savedPage && BUBBLE_PAGES.includes(savedPage)) selectedPage = savedPage;
  } catch {}
  let noticeState = null; // { title, body, detail, meta, tone }
  let currentTalkLine = "";
  let currentBubbleText = "", currentBubbleMeta = "", currentBubbleTone = "normal";
  let currentFacing = "right", currentMirrored = false, currentSurfaceMode = "light";
  let latestQuota = null, quotaFetchedAt = 0, quotaSnapshotTs = 0, quotaLoading = false, quotaPoolIdx = 0;
  let activeConversationId = "";
  let petUsage = {
    todayTokens: { prompt: 0, cache: 0, output: 0, total: 0 },
    todaySteps: 0,
    latest: null,
    activity: { last15Days: [], last15TotalTokens: 0, last15MaxTokens: 0 },
  };
  let petSummaryFetchedAt = 0, chartSignature = "";

  function detectConversationId() {
    try {
      const m = /\/c\/([a-zA-Z0-9_-]+)/.exec(String(win.location?.pathname || ""));
      if (m) return m[1];
      const view = doc.querySelector?.('[data-testid="conversation-view"]');
      const attrId = view?.getAttribute?.("data-conversation-id") || view?.getAttribute?.("data-id") || "";
      if (/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/.test(attrId)) return attrId;
    } catch {}
    return "";
  }

  function applyFreshQuota(parsed) {
    if (!parsed?.groups?.length) return false;
    const snapTs = Math.max(parsed.fetchedAt || 0, parsed.observedAt || 0);
    // 防旧缓存回盖：只接受更新鲜或相同时间戳的实时快照
    if (latestQuota?.groups?.length && snapTs > 0 && quotaSnapshotTs > 0 && snapTs < quotaSnapshotTs && (parsed.cached || parsed.stale)) {
      return false;
    }
    latestQuota = parsed;
    quotaFetchedAt = Date.now();
    if (snapTs > quotaSnapshotTs) quotaSnapshotTs = snapTs;
    return true;
  }
  const frameReady = { idle: false, blink: false, proud: false, sad: false, bite: false, hiss: false };
  const frameFailed = { idle: false, blink: false, proud: false, sad: false, bite: false, hiss: false };
  let idleRetryCount = 0;

  const dialogueBank = {};
  for (const k of Object.keys(DEFAULT_DIALOGUE)) dialogueBank[k] = DEFAULT_DIALOGUE[k].slice();
  const reactionMap = Object.assign({}, DEFAULT_REACTIONS);
  const lastLineByKind = new Map();
  function mergeDialogue(source) {
    if (!source || typeof source !== "object") return;
    const lines = source.lines && typeof source.lines === "object" ? source.lines : source;
    for (const k of Object.keys(lines)) {
      if (Array.isArray(lines[k])) {
        const clean = lines[k].filter((x) => typeof x === "string" && x.trim().length > 0);
        if (clean.length) dialogueBank[k] = clean;
      }
    }
    if (source.reactions && typeof source.reactions === "object") {
      for (const k of Object.keys(source.reactions)) {
        if (typeof source.reactions[k] === "string" && source.reactions[k].trim()) {
          reactionMap[k] = source.reactions[k].trim();
        }
      }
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

  let blinkTimer = null, blinkOffTimer = null, bubbleTimer = null, noticeTimer = null;
  let expressionTimer = null, cueTimer = null, transientTimer = null;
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
  function saveSelectedPage() {
    try { win.localStorage?.setItem?.(PAGE_STORAGE_KEY, selectedPage); } catch {}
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
*,*::before,*::after{box-sizing:border-box;}[hidden]{display:none !important;}
.pet-stage{--pet-width:176px;--pet-scale:1;--pet-bubble-scale:1;--pet-opacity:1;position:fixed;left:0;top:0;width:var(--pet-width);opacity:var(--pet-opacity);pointer-events:none;user-select:none;-webkit-user-select:none;will-change:transform;transform:translate3d(0,0,0);isolation:isolate;}
.pet-stage[data-snapping="true"]{transition:transform 320ms cubic-bezier(.22,1.18,.36,1);}
.pet-stage[data-hidden="true"]{display:none !important;}
.pet-stage[data-paused="true"],.pet-stage[data-paused="true"] *,.pet-stage[data-paused="true"] *::before,.pet-stage[data-paused="true"] *::after{animation-play-state:paused !important;}
.pet-stage[data-reduced-motion="true"] *,.pet-stage[data-reduced-motion="true"] *::before,.pet-stage[data-reduced-motion="true"] *::after{animation:none !important;transition:none !important;}
@media (prefers-reduced-motion:reduce){.pet-stage *,.pet-stage *::before,.pet-stage *::after{animation:none !important;transition:none !important;}}

/* Cat hit area, motion & upstream character layers */
.pet-hit{position:relative;width:100%;pointer-events:auto;cursor:grab;touch-action:none;outline:none;}
.pet-hit:active,.pet-stage[data-state="dragged"] .pet-hit{cursor:grabbing;}
.pet-hit:focus-visible{filter:drop-shadow(0 0 3px #a490ec);}
.pet-motion{position:relative;width:100%;transform-origin:50% 100%;isolation:isolate;}
.pet-stage[data-state="idle"] .pet-motion{animation:agy-pet-breath 4.2s ease-in-out infinite;}
.pet-stage[data-state="thinking"] .pet-motion{animation:agy-pet-ponder 3.2s ease-in-out infinite;}
.pet-stage[data-state="success"] .pet-motion{animation:agy-pet-duang 720ms ease-out 1 both;}
.pet-stage[data-state="warning"] .pet-motion,.pet-stage[data-state="error"] .pet-motion{animation:agy-pet-worry 3.6s ease-in-out infinite;}
.pet-stage[data-state="release"] .pet-motion{animation:agy-pet-rebound 560ms cubic-bezier(.22,1.25,.36,1) 1 both;}
.pet-stage[data-state="petting"] .pet-motion{animation:agy-pet-nuzzle 1.6s ease-in-out 1 both;}
.pet-stage[data-state="pressed"] .pet-motion,.pet-stage[data-state="dragged"] .pet-motion{animation:none;transform:none;}

.pet-face{position:relative;width:100%;aspect-ratio:1372/1146;line-height:0;transform-origin:50% 100%;transform:none;transition:transform 260ms cubic-bezier(.22,.7,.3,1),scale 180ms cubic-bezier(.2,.8,.3,1.4);scale:1;}
.pet-stage[data-facing="left"] .pet-face{transform:rotateY(180deg);}
.pet-stage[data-pressed="true"]:not([data-state="dragged"]) .pet-face{scale:1.08 .86;}
.pet-frame{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block;user-select:none;-webkit-user-drag:none;pointer-events:none;}
.pet-frame--idle{opacity:1;}
.pet-frame--blink,.pet-frame--proud,.pet-frame--sad,.pet-frame--bite,.pet-frame--hiss,.pet-sticker-reaction{opacity:0;}
.pet-sticker-reaction{object-position:center bottom;}
.pet-stage[data-blink="true"] .pet-frame--blink{opacity:1;}
.pet-stage[data-blink="true"] .pet-frame--idle{opacity:0;}
.pet-stage[data-expression] .pet-frame--idle{opacity:0;}
.pet-stage[data-expression="proud"] .pet-frame--proud{opacity:1;}
.pet-stage[data-expression="sad"] .pet-frame--sad,.pet-stage[data-expression="crying"] .pet-frame--sad{opacity:1;}
.pet-stage[data-expression="proud"] .pet-frame--blink,.pet-stage[data-expression="sad"] .pet-frame--blink,.pet-stage[data-expression="crying"] .pet-frame--blink{opacity:0;}

/* Upstream v0.2.20 dialogue reaction cues & composited bite/hiss/sticker overlays */
.pet-stage[data-cue] .pet-frame--idle{opacity:0;}
.pet-stage[data-cue^="sticker-"]:not([data-sticker-ready="true"]) .pet-frame--idle{opacity:1;}
.pet-stage[data-cue^="sticker-"][data-sticker-ready="true"] .pet-sticker-reaction{opacity:1;}
.pet-stage[data-cue="bite"] .pet-frame--bite,.pet-stage[data-cue="hiss"] .pet-frame--hiss,.pet-stage[data-cue="crying"] .pet-frame--sad,
.pet-stage:is([data-cue="shy"],[data-cue="scroll"],[data-cue="sleepy"],[data-cue="pet"],[data-cue="bounce"]) .pet-frame--blink,
.pet-stage:is([data-cue="price"],[data-cue="praise"],[data-cue="context"],[data-cue="meow"],[data-cue="thinking"],[data-cue="win"],[data-cue="saving"],[data-cue="tuft"],[data-cue="bite"],[data-cue="hiss"]) .pet-frame--proud{opacity:1;}
.pet-frame--hiss{z-index:1;clip-path:ellipse(7.4% 4.1% at 42% 78%);}
.pet-frame--bite{z-index:1;clip-path:polygon(42% 74%,51% 74%,51% 79%,57% 79%,58% 87%,58% 97%,42% 97%);}

/* Upstream wagging tail behind pet + orbiting cue symbols */
.pet-cue-tail{display:none;position:absolute;z-index:-1;width:44%;height:auto;right:-16%;bottom:10%;pointer-events:none;transform-origin:18% 85%;user-select:none;-webkit-user-drag:none;}
.pet-stage[data-facing="left"] .pet-cue-tail,.pet-stage[data-dock="right"] .pet-cue-tail{left:-16%;right:auto;scale:-1 1;transform-origin:82% 85%;}
.pet-stage[data-dock="left"] .pet-cue-tail{left:auto;right:-16%;scale:1;transform-origin:18% 85%;}
.pet-stage:is([data-cue="bite"],[data-cue="meow"],[data-cue="pet"],[data-cue="win"],[data-cue="bounce"],[data-cue="shy"]) .pet-cue-tail{display:block;animation:cue-tail-sweep 860ms ease-in-out 2;}

.pet-line-cue{position:absolute;z-index:3;top:23%;right:12%;color:#f0caff;text-shadow:0 1px 4px #674395;pointer-events:none;font-weight:700;font-size:calc(20px * var(--pet-scale));}
.pet-stage[data-cue="praise"] .pet-line-cue::before{content:"✧";}
.pet-stage[data-cue="win"] .pet-line-cue::before{content:"✦ ✦";}
.pet-stage[data-cue="tuft"] .pet-line-cue::before,.pet-stage[data-cue="price"] .pet-line-cue::before{content:"！";}
.pet-stage[data-cue="sleepy"] .pet-line-cue::before{content:"ᶻ z";}
.pet-stage:is([data-cue="saving"],[data-cue="context"],[data-cue="pet"]) .pet-line-cue::before{content:"♡";}
.pet-stage[data-cue="thinking"] .pet-line-cue::before{content:"…";}
.pet-stage[data-cue="meow"] .pet-line-cue::before{content:"♪";}

.pet-cue-orbit,.pet-cue-orbit-second{position:absolute;z-index:4;pointer-events:none;top:24%;right:7%;color:#ffe6a6;text-shadow:0 1px 2px #7b4199,0 0 10px #f2a9e1;font-size:calc(34px * var(--pet-scale));line-height:1;}
.pet-cue-orbit-second{top:14%;right:26%;font-size:calc(22px * var(--pet-scale));color:#ffb6e2;}
.pet-stage:is([data-cue="praise"],[data-cue="win"],[data-cue="meow"],[data-cue="pet"],[data-cue="bite"],[data-cue="bounce"]) .pet-cue-orbit::before{content:"✦";display:block;animation:cue-orbit-rise 890ms cubic-bezier(.2,.7,.28,1.24) 2;}
.pet-stage:is([data-cue="praise"],[data-cue="win"],[data-cue="meow"],[data-cue="pet"],[data-cue="bite"],[data-cue="bounce"]) .pet-cue-orbit-second::before{content:"✧";display:block;animation:cue-orbit-rise 890ms 100ms cubic-bezier(.2,.7,.28,1.24) 2;}
.pet-stage:is([data-cue="hiss"],[data-cue="tuft"],[data-cue="price"]) .pet-cue-orbit::before{content:"✧";display:block;animation:cue-puff 600ms ease-out;}
.pet-stage:is([data-cue="shy"],[data-cue="context"],[data-cue="saving"]) .pet-cue-orbit::before{content:"♥";color:#ffb1d8;display:block;animation:cue-orbit-rise 950ms ease-out 2;}

.pet-stage:not([data-reduced-motion="true"]) :is(.pet-motion,.pet-face){--cue-lift:calc(var(--pet-width) * -.055);}
.pet-stage[data-cue="bounce"]:not([data-reduced-motion="true"]) .pet-face{animation:line-bounce 320ms ease-out;}
.pet-stage:is([data-cue="bite"],[data-cue="meow"],[data-cue="win"],[data-cue="bounce"]):not([data-reduced-motion="true"]) .pet-face{animation:cue-happy-hop 670ms cubic-bezier(.2,.68,.33,1.3) 2;}
.pet-stage:is([data-cue="hiss"],[data-cue="tuft"],[data-cue="price"]):not([data-reduced-motion="true"]) .pet-face{animation:cue-startle 520ms ease-out;}
.pet-stage:is([data-cue="pet"],[data-cue="shy"],[data-cue="crying"]):not([data-reduced-motion="true"]) .pet-face{animation:cue-snuggle 800ms ease-in-out 2;}

.pet-fallback{position:absolute;inset:4%;display:none;align-items:center;justify-content:center;pointer-events:none;}
.pet-fallback svg,.pet-particle svg{width:100%;height:100%;display:block;}
.pet-stage[data-fallback="svg"] .pet-fallback{display:flex;}
.pet-stage[data-fallback="svg"] .pet-frame{opacity:0 !important;}
.pet-thinking-dots{position:absolute;top:4%;right:1%;left:auto;width:28%;opacity:0;pointer-events:none;transition:opacity 180ms ease;}
.pet-thinking-dots svg{width:100%;height:auto;display:block;transform:scaleX(1);transform-origin:50% 50%;}
.pet-stage[data-facing="left"] .pet-thinking-dots{left:1%;right:auto;}
.pet-stage[data-facing="left"] .pet-thinking-dots svg{transform:scaleX(-1);}
.pet-stage[data-state="thinking"] .pet-thinking-dots{opacity:1;animation:agy-pet-float 1.9s ease-in-out infinite;}

/* Click affection hearts + star candy particles */
.pet-particles{position:absolute;inset:-40% -35% 0 -35%;pointer-events:none;overflow:visible;z-index:12;}
.pet-particle{position:absolute;pointer-events:none;line-height:1;animation:agy-click-float 1.2s ease-out both;}
.pet-particle--heart-txt{color:#ff9fc6;text-shadow:0 0 5px #aa477b;font-size:calc(32px * var(--pet-scale));margin-left:-.5em;}
.pet-particle--star-candy img{display:block;width:calc(36px * var(--pet-scale));height:auto;filter:drop-shadow(0 0 4px #a174de85);}
.pet-particle--svg{width:calc(26px * var(--pet-scale));height:calc(26px * var(--pet-scale));}

/* Upstream v0.2.20 Star-Crystal Oval Bubble (100% original pastel lavender star crystal) */
.pet-bubble-anchor{position:absolute;left:0;right:0;bottom:calc(100% + 26px * var(--pet-bubble-scale,1));height:0;pointer-events:none;z-index:5;}
.pet-stage[data-vpos="below"] .pet-bubble-anchor{bottom:auto;top:calc(100% + 30px * var(--pet-bubble-scale,1));}

.pet-bubble{
  --agy-anchor:50%;
  position:absolute;left:50%;bottom:0;transform:translateX(-50%);
  zoom:var(--pet-bubble-scale,1);
  width:306px;height:190px;min-height:190px;max-height:190px;
  padding:14px 60px;
  border:2px solid #b89af4;border-radius:50%;
  background:radial-gradient(circle at 18% 25%,#f8dcff 0,transparent 30%),radial-gradient(circle at 85% 70%,#d8e5ff 0,transparent 35%),linear-gradient(135deg,#fff9fffa,#eee6fffa 55%,#e0dcfffa);
  color:#6842a2;
  box-shadow:inset 0 0 20px #fff,0 0 16px #b58cff45,0 5px 18px #48317928;
  display:grid;grid-template-rows:23px minmax(0,1fr) 15px 15px 22px;align-items:center;align-content:normal;gap:3px;
  text-align:center;line-height:1.5;font-size:15px;overflow-wrap:anywhere;
  opacity:0;visibility:hidden;pointer-events:none;cursor:pointer;
  transition:opacity 150ms ease,visibility 0s linear 150ms;
}
.pet-bubble[data-open="true"]{opacity:1;visibility:visible;pointer-events:auto;transition:opacity 150ms ease,visibility 0s linear 0s;}
.pet-stage[data-align="right"] .pet-bubble{left:auto;right:40px;transform:none;--agy-anchor:74%;}
.pet-stage[data-align="left"] .pet-bubble{left:16px;right:auto;transform:none;--agy-anchor:26%;}
.pet-stage[data-vpos="below"] .pet-bubble{bottom:auto;top:0;}
.pet-bubble[data-page="latest"]{padding-inline:45px 59px;}
.pet-bubble[data-tone="warning"]{border-color:#e8b366;}
.pet-bubble[data-tone="error"]{border-color:#e27c9d;}

/* Two upstream oval thought dots */
.pet-bubble::after{
  content:"";position:absolute;bottom:-12px;left:calc(var(--agy-anchor) - 10px);
  width:20px;height:13px;border-radius:50%;
  background:#f3eaff;border:3px solid #b89af4;box-shadow:0 0 9px #c9a4ff80;pointer-events:none;
}
.pet-bubble::before{
  content:"";position:absolute;bottom:-24px;left:calc(var(--agy-anchor) - 24px);
  width:11px;height:8px;border-radius:50%;
  background:#f3eaff;border:2.5px solid #b89af4;box-shadow:0 0 9px #c9a4ff80;pointer-events:none;
}
.pet-stage[data-align="right"] .pet-bubble::after{bottom:-4px;}
.pet-stage[data-align="right"] .pet-bubble::before{left:calc(var(--agy-anchor) + 12px);bottom:-18px;}
.pet-stage[data-align="left"] .pet-bubble::after{bottom:-4px;}
.pet-stage[data-align="left"] .pet-bubble::before{left:calc(var(--agy-anchor) - 22px);bottom:-18px;}
.pet-stage[data-vpos="below"] .pet-bubble::after{bottom:auto;top:-12px;}
.pet-stage[data-vpos="below"] .pet-bubble::before{bottom:auto;top:-24px;}
.pet-stage[data-vpos="below"][data-align="right"] .pet-bubble::after,.pet-stage[data-vpos="below"][data-align="left"] .pet-bubble::after{top:-4px;}
.pet-stage[data-vpos="below"][data-align="right"] .pet-bubble::before,.pet-stage[data-vpos="below"][data-align="left"] .pet-bubble::before{top:-18px;}

/* Upstream top-left star & clickable top-right seated mini Gemini */
.pet-bubble-star,.pet-bubble-mini{position:absolute;top:20%;height:auto;translate:-50% -50%;user-select:none;-webkit-user-drag:none;}
.pet-bubble-star{left:10%;width:82.5px;pointer-events:none;z-index:1;transform-origin:center;transition:transform 220ms cubic-bezier(.18,.78,.28,1);}
.pet-stage[data-pressed="true"] .pet-bubble-star{transform:rotate(45deg);transition-duration:80ms;}
.pet-bubble-mini{left:94%;top:26%;width:110px;pointer-events:auto;cursor:pointer;z-index:3;}
.pet-bubble-mini:focus-visible{outline:2px solid #6851c6;outline-offset:2px;border-radius:14px;}
.pet-bubble-star[data-failed="true"],.pet-bubble-mini[data-failed="true"]{display:none !important;}
.pet-bubble-close{position:absolute;top:1px;right:74px;z-index:4;width:22px;height:22px;padding:0;display:inline-flex;align-items:center;justify-content:center;border-radius:50%;border:1.5px solid #c3a8f6;background:linear-gradient(135deg,#fff9ff,#ede3ff);color:#7e57bd;box-shadow:0 2px 6px #6b49a82b,inset 0 0 6px #fff;cursor:pointer;pointer-events:auto;transition:transform 140ms ease,background 140ms ease,color 140ms ease,border-color 140ms ease;}
.pet-bubble-close:hover{background:linear-gradient(135deg,#fff,#e5d4ff);color:#5c3899;border-color:#9e77eb;transform:scale(1.08);}
.pet-bubble-close:active{transform:scale(.95);}
.pet-bubble-close:focus-visible{outline:2px solid #6556ba;outline-offset:2px;}

/* Grid rows inside the 306x190 oval */
.pet-bubble-title-wrap{grid-row:1;grid-column:1;min-width:0;padding:0 12px;display:flex;justify-content:center;align-items:center;}
.pet-bubble[data-page="quota"] .pet-bubble-title-wrap{width:calc(100% - 26.4px);}
.pet-bubble-title{font-size:16px;font-weight:700;color:#7950b6;letter-spacing:1px;text-shadow:0 0 12px #d8b5ff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.pet-bubble-title[data-clickable="true"]{cursor:pointer;}

/* Page 1: Quota (5h, 1w, Context Load) */
.pet-quota{grid-row:2 / 5;grid-column:1;width:calc(100% - 26.4px);margin:0;text-align:left;}
.pet-quota-label{display:flex;justify-content:space-between;align-items:baseline;font-size:12px;color:#7753aa;margin-top:3px;}
.pet-quota-label > span{
  font-size:12px;font-weight:900;letter-spacing:.05em;color:#714eb8;
  background:linear-gradient(105deg,#774ac2 20%,#b67ae3 40%,#fef5ff 50%,#9864da 60%,#7048be 80%) 120% center/230% auto;
  background-clip:text;-webkit-background-clip:text;-webkit-text-fill-color:transparent;
  animation:quota-label-glow 3.6s ease-in-out infinite;
}
.pet-quota-label--week > span{animation-delay:1.2s;}
.pet-quota-label--ctx > span{animation-delay:2.2s;}
.pet-quota-pct{
  font-size:12px;font-weight:800;font-variant-numeric:tabular-nums;
  color:#8851cd;background:linear-gradient(110deg,#6273ec,#b04fd0,#e687ce);
  background-clip:text;-webkit-background-clip:text;-webkit-text-fill-color:transparent;
}
.pet-quota-pct[data-level="low"]{background:none;-webkit-text-fill-color:#b97b27;color:#b97b27;}
.pet-quota-pct[data-level="critical"]{background:none;-webkit-text-fill-color:#ce4f76;color:#ce4f76;}
.pet-quota-pct[data-level="unknown"]{background:none;-webkit-text-fill-color:#8851cd;color:#8851cd;}
.pet-quota-track{height:7px;margin:3px 0 4px;border-radius:999px;background:#d9c9ee;box-shadow:inset 0 1px 4px #7952a82c;overflow:hidden;position:relative;}
.pet-quota-track[data-known="false"]{background:#e6d5ff;}
.pet-quota-fill{display:block;height:100%;width:0%;border-radius:inherit;position:relative;overflow:hidden;background:linear-gradient(90deg,#7778ff,#b47dff,#f1a5e6);box-shadow:0 0 10px #b381ff;transition:width 240ms ease-out;}
.pet-quota-fill::after{content:"";position:absolute;inset:0;background:linear-gradient(105deg,transparent 20%,#ffffff80 48%,transparent 75%);transform:translateX(-120%);animation:agy-quota-flow 3.6s ease-in-out infinite;}
.pet-quota-track[data-win="weekly"] .pet-quota-fill::after{animation-delay:1.2s;}
.pet-quota-track[data-win="context"][data-known="true"] .pet-quota-fill{background:linear-gradient(90deg,#5366e6,#9b66ed);box-shadow:0 0 8px #7867e6;}
.pet-quota-track[data-level="low"] .pet-quota-fill{background:linear-gradient(90deg,#ecaa47,#ffd38b);box-shadow:0 0 10px #edb45266;}
.pet-quota-track[data-level="critical"] .pet-quota-fill{background:linear-gradient(90deg,#e56b88,#ffa2ac);box-shadow:0 0 10px #ed789666;}
.pet-quota-track[data-known="false"] .pet-quota-fill{width:100% !important;background:repeating-linear-gradient(120deg,#b696ee 0,#b696ee 7px,#d4b6f6 7px,#d4b6f6 14px);opacity:.7;box-shadow:none;}
.pet-quota-track[data-known="false"] .pet-quota-fill::after{display:none;}

/* Page 2 & 3 & Notice: Value / Detail / Meta */
.pet-bubble-value{
  grid-row:2;grid-column:1;font-size:28px;font-weight:800;line-height:1.2;
  color:#8851cd;background:linear-gradient(110deg,#6273ec,#b04fd0,#e687ce);
  background-clip:text;-webkit-background-clip:text;-webkit-text-fill-color:transparent;
}
.pet-bubble[data-page="talk"] .pet-bubble-value{
  cursor:pointer;text-wrap:balance;overflow-wrap:anywhere;
  font-size:clamp(15px,var(--talk-font,20px),23px);line-height:1.27;
  display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;overflow:hidden;
}
.pet-bubble[data-page="notice"] .pet-bubble-value{
  display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;
  font-size:18px;line-height:1.25;
}
.pet-bubble[data-page="today"] .pet-bubble-value{white-space:nowrap;font-size:28px;line-height:1.15;overflow:hidden;text-overflow:ellipsis;}
.pet-bubble-detail{grid-row:3;grid-column:1;font-size:10px;color:#80659f;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;}
.pet-bubble[data-page="today"] .pet-bubble-detail,.pet-bubble[data-page="notice"] .pet-bubble-detail{font-size:9px;}
.pet-bubble-meta{grid-row:4;grid-column:1;font-size:10px;line-height:1.35;color:#80659f;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;}
.pet-bubble[data-page="today"] .pet-bubble-meta{font-size:9px;}

/* Page 4: Last 15 Days Token Chart */
.pet-history{grid-area:2/1/5/2;min-width:0;z-index:2;align-self:start;font-size:9px;color:#644882;--accent-col:#a484ed;--ok:#63aaae;--warn:#ba6caa;--border-col:#bea8dd;}
.pet-token-chart .telemetry-chart-head{display:flex;flex-wrap:wrap;justify-content:center;column-gap:5px;line-height:1.25;}
.pet-token-chart .telemetry-chart-title{display:none;}
.pet-token-chart .telemetry-chart-legend{width:100%;display:flex;justify-content:center;gap:5px;font-size:8px;}
.pet-token-chart .telemetry-chart-legend i{display:inline-block;width:5px;height:4px;margin-right:2px;border-radius:2px;vertical-align:middle;}
.pet-token-chart .telemetry-legend-line{height:2px !important;}
.pet-token-chart svg{display:block;width:100%;height:55px;}
.pet-token-chart .telemetry-axis-row{display:flex;justify-content:space-between;font-size:8px;}
.pet-token-context{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px;font-weight:700;font-size:9px;}

/* Page 5: Cache & Context Panel */
.pet-cache-panel{grid-area:2/1/5/2;text-align:center;color:#5f4596;font-size:10px;line-height:1.55;padding:7px 4px;border:1px solid #b1a2e8;border-radius:14px;background:linear-gradient(145deg,#e8eeff,#f0e8ff);z-index:2;}
.pet-cache-ratio{display:block;color:#5640ac;font-size:17px;font-weight:800;margin-bottom:2px;}
.pet-cache-context{font-size:9.5px;color:#5f4596;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.pet-cache-track{display:flex;height:7px;overflow:hidden;border-radius:10px;background:#d9d6ee;margin:4px 2px;}
.pet-cache-track span{flex-shrink:0;background:var(--cache-color);}
.pet-cache-panel [data-kind="input"]{--cache-color:#a273db;}
.pet-cache-panel [data-kind="cache"]{--cache-color:#4878df;}
.pet-cache-panel [data-kind="output"]{--cache-color:#218b89;}
.pet-cache-breakdown{display:flex;justify-content:space-evenly;gap:3px;font-size:8px;}
.pet-cache-breakdown span{border-left:2px solid var(--cache-color);padding-left:3px;text-align:left;}
.pet-cache-breakdown b{display:block;font-size:10px;color:#4a338c;}

/* Bottom 5-page carousel nav (‹ 1 / 5 ›) */
.pet-bubble-nav{grid-row:5;grid-column:1;align-self:end;display:flex;justify-content:center;align-items:center;gap:8px;height:22px;margin:0;z-index:2;}
.pet-bubble-nav button{padding:0 8px;height:20px;line-height:18px;font-size:17px;border-radius:5px;color:#9672bc;border:1px solid #ded0ed;background:#fcf5ffb0;cursor:pointer;font-family:inherit;}
.pet-bubble-nav button:hover{background:#f2e6ff;color:#6842a2;}
.pet-bubble-nav button:focus-visible{outline:2px solid #6556ba;outline-offset:2px;}
.pet-bubble-nav span{font-size:9px;color:#8d8aa5;font-variant-numeric:tabular-nums;}

@keyframes agy-pet-breath{0%,100%{transform:translateY(0) scale(1);}50%{transform:translateY(-1.5px) scale(1.004,1.008);}}
@keyframes agy-pet-ponder{0%,100%{transform:rotate(-.8deg) translateY(0);}50%{transform:rotate(.8deg) translateY(-1.5px);}}
@keyframes agy-pet-duang{0%,100%{transform:translateY(0) scale(1);}18%{transform:scale(1.025,.975);}43%{transform:translateY(-7px) scale(.99,1.025);}70%{transform:translateY(0) scale(1.012,.988);}}
@keyframes agy-pet-worry{0%,100%{transform:rotate(-.4deg);}50%{transform:rotate(.4deg) translateY(1px);}}
@keyframes agy-pet-rebound{0%{transform:scale(1.025,.965);}36%{transform:scale(.985,1.025);}65%{transform:scale(1.01,.992);}100%{transform:scale(1);}}
@keyframes agy-pet-nuzzle{0%,100%{transform:rotate(0);}25%{transform:rotate(-1.5deg);}70%{transform:rotate(1.5deg);}}
@keyframes agy-pet-float{0%,100%{transform:translateY(0);}50%{transform:translateY(-3px);}}
@keyframes agy-quota-flow{0%,20%{transform:translateX(-120%);}80%,100%{transform:translateX(120%);}}
@keyframes quota-label-glow{0%,20%{background-position:120% center;}80%,100%{background-position:-120% center;}}
@keyframes agy-quota-refresh{to{transform:rotate(1turn);}}
@keyframes agy-click-float{0%{opacity:.1;transform:translateY(6px) scale(.75);}22%{opacity:1;}100%{opacity:0;transform:translate(var(--drift,14px),var(--rise,-35px)) scale(1.1);}}
@keyframes line-bounce{40%{scale:1.045 .92;}75%{scale:.985 1.025;}}
@keyframes cue-tail-sweep{0%,100%{rotate:-17deg;}45%{rotate:19deg;}}
@keyframes cue-orbit-rise{0%{opacity:0;scale:.45;translate:0 11px;}45%{opacity:1;scale:1.12;}100%{opacity:.85;scale:.86;translate:11px -15px;}}
@keyframes cue-puff{0%{opacity:0;scale:.5;}55%{opacity:1;scale:1.18;translate:8px -6px;}100%{opacity:.4;scale:.88;translate:12px -9px;}}
@keyframes cue-happy-hop{0%,100%{translate:0;scale:1;}30%{translate:0 var(--cue-lift,-9px);scale:.98 1.045;rotate:-3deg;}65%{scale:1.065 .945;rotate:3deg;}}
@keyframes cue-startle{0%,100%{rotate:0deg;scale:1;}25%{rotate:-6deg;scale:1.065 .93;}60%{rotate:4deg;scale:.98 1.025;}}
@keyframes cue-snuggle{0%,100%{rotate:0deg;}45%{rotate:5deg;translate:0 3px;scale:1.035 .965;}}`;

  const stage = mk("div", "pet-stage", { "data-state": "idle", "data-facing": "right", "data-mirrored": "false", "data-dock": dockedSide });

  // Upstream 5-page Star-Crystal Oval Bubble
  const bubbleAnchor = mk("div", "pet-bubble-anchor");
  const bubbleEl = mk("section", "pet-bubble", { role: "status", "aria-live": "polite", "data-open": "false", "data-page": selectedPage, "aria-hidden": "true" });
  const bubbleStarImg = mk("img", "pet-bubble-star", { alt: "", draggable: "false" });
  const bubbleMiniImg = mk("img", "pet-bubble-mini", { role: "button", tabindex: "0", "aria-label": "查看缓存与上下文", alt: "", draggable: "false" });
  const bubbleCloseBtn = mk("button", "pet-bubble-close", { type: "button", "aria-label": "关闭气泡", title: "关闭气泡" });
  bubbleCloseBtn.innerHTML = '<svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M2.5 2.5 9.5 9.5M9.5 2.5 2.5 9.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  on(bubbleStarImg, "error", () => bubbleStarImg.setAttribute("data-failed", "true"));
  on(bubbleStarImg, "load", () => bubbleStarImg.removeAttribute("data-failed"));
  on(bubbleMiniImg, "error", () => bubbleMiniImg.setAttribute("data-failed", "true"));
  on(bubbleMiniImg, "load", () => bubbleMiniImg.removeAttribute("data-failed"));

  const bubbleTitleWrap = mk("div", "pet-bubble-title-wrap");
  const bubbleTitle = mk("span", "pet-bubble-title", null, "Gemini Models");
  bubbleTitleWrap.append(bubbleTitle);

  // Page 1: Quota (5h, 1w, Context Load)
  const quotaEl = mk("div", "pet-quota");
  function makeQuotaRow(winKey, labelText, clsMod, ariaLabel) {
    const label = mk("div", "pet-quota-label" + (clsMod ? " " + clsMod : ""));
    const nameSpan = mk("span", null, null, labelText);
    const pctEl = mk("strong", "pet-quota-pct", { "data-win": winKey, "data-level": "unknown" }, "—");
    label.append(nameSpan, pctEl);
    const track = mk("div", "pet-quota-track", { "data-win": winKey, "data-known": "false", "data-level": "unknown", role: "progressbar", "aria-label": ariaLabel, "aria-valuemin": "0", "aria-valuemax": "100" });
    const fill = mk("span", "pet-quota-fill", { "data-win": winKey });
    track.append(fill);
    return { label, pctEl, track, fill };
  }
  const quota5h = makeQuotaRow("5h", "5 小时", "", "五小时剩余额度");
  const quotaWeekly = makeQuotaRow("weekly", "1 周", "pet-quota-label--week", "一周剩余额度");
  const quotaCtx = makeQuotaRow("context", "上下文负载", "pet-quota-label--ctx", "估算上下文负载");
  quotaEl.append(quota5h.label, quota5h.track, quotaWeekly.label, quotaWeekly.track, quotaCtx.label, quotaCtx.track);

  // Page 2 / 3 / Notice text slots
  const valueEl = mk("div", "pet-bubble-value", { hidden: "" }); valueEl.hidden = true;
  const detailEl = mk("div", "pet-bubble-detail", { hidden: "" }); detailEl.hidden = true;
  const metaEl = mk("div", "pet-bubble-meta");

  // Page 4: Last 15 days chart
  const historyEl = mk("div", "pet-history", { hidden: "" }); historyEl.hidden = true;
  const tokenChartEl = mk("div", "pet-token-chart");
  const tokenContextEl = mk("div", "pet-token-context");
  historyEl.append(tokenChartEl, tokenContextEl);

  // Page 5: Cache & context panel
  const cachePanelEl = mk("div", "pet-cache-panel", { hidden: "" }); cachePanelEl.hidden = true;
  const cacheRatioEl = mk("strong", "pet-cache-ratio", null, "缓存命中 —");
  const cacheContextEl = mk("div", "pet-cache-context", null, "上下文 —");
  const cacheTrackEl = mk("div", "pet-cache-track", { role: "img", "aria-label": "Token 分布" });
  const cacheBreakdownEl = mk("div", "pet-cache-breakdown");
  const cacheNums = {};
  for (const [k, lbl] of [["input", "新输入"], ["cache", "缓存读取"], ["output", "输出"]]) {
    const sp = mk("span", null, { "data-kind": k });
    sp.append(doc.createTextNode ? doc.createTextNode(lbl + " ") : mk("i", null, null, lbl + " "));
    const b = mk("b", null, { "data-cache-val": k }, "—");
    cacheNums[k] = b;
    sp.append(b);
    cacheBreakdownEl.append(sp);
  }
  cachePanelEl.append(cacheRatioEl, cacheContextEl, cacheTrackEl, cacheBreakdownEl);

  // Bottom 5-page nav
  const navEl = mk("nav", "pet-bubble-nav");
  const navPrevBtn = mk("button", "pet-nav-prev", { type: "button", "aria-label": "上一页" }, "‹");
  const navPageEl = mk("span", "pet-nav-page", null, "1 / 5");
  const navNextBtn = mk("button", "pet-nav-next", { type: "button", "aria-label": "下一页" }, "›");
  navEl.append(navPrevBtn, navPageEl, navNextBtn);

  bubbleEl.append(bubbleStarImg, bubbleMiniImg, bubbleCloseBtn, bubbleTitleWrap, quotaEl, valueEl, detailEl, metaEl, historyEl, cachePanelEl, navEl);
  bubbleAnchor.append(bubbleEl);

  // Cat hit surface, motion, tail, orbits, 6 frames + sticker layer
  const hitEl = mk("div", "pet-hit", { role: "button", tabindex: "0", "aria-label": "星语猫娘桌宠" });
  const motionEl = mk("div", "pet-motion");
  const cueTailImg = mk("img", "pet-cue-tail", { alt: "", draggable: "false" });
  const cueOrbitEl = mk("span", "pet-cue-orbit", { "aria-hidden": "true" });
  const cueOrbit2El = mk("span", "pet-cue-orbit-second", { "aria-hidden": "true" });
  const faceEl = mk("div", "pet-face");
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
  const idleImg = makeFrameImg("idle", "idle");
  const blinkImg = makeFrameImg("blink", "blink");
  const proudImg = makeFrameImg("proud", "proud");
  const sadImg = makeFrameImg("sad", "sad");
  const biteImg = makeFrameImg("bite", "bite");
  const hissImg = makeFrameImg("hiss", "hiss");
  const stickerImg = mk("img", "pet-frame pet-sticker-reaction", { alt: "", draggable: "false" });
  const lineCueEl = mk("span", "pet-line-cue", { "aria-hidden": "true" });
  const fallbackEl = mk("div", "pet-fallback"); fallbackEl.innerHTML = FALLBACK_CAT_SVG;
  const thinkingDotsEl = mk("div", "pet-thinking-dots"); thinkingDotsEl.innerHTML = SVG_EFFECTS.thinking;
  const particlesEl = mk("div", "pet-particles");

  faceEl.append(idleImg, proudImg, sadImg, blinkImg, biteImg, hissImg, stickerImg, lineCueEl, fallbackEl);
  motionEl.append(cueTailImg, cueOrbitEl, cueOrbit2El, faceEl, thinkingDotsEl, particlesEl);
  hitEl.append(motionEl);
  stage.append(bubbleAnchor, hitEl);
  shadow.append(styleEl, stage);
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
    biteImg.src = buildAssetUrl(cfg.assetBaseUrl, "pet", "bite-soft.png") + suffix;
    hissImg.src = buildAssetUrl(cfg.assetBaseUrl, "pet", "hiss-soft.png") + suffix;
    bubbleStarImg.src = buildAssetUrl(cfg.assetBaseUrl, "effects", "bubble-star.png") + suffix;
    bubbleMiniImg.src = buildAssetUrl(cfg.assetBaseUrl, "effects", "bubble-mini-gemini-seated.png") + suffix;
    cueTailImg.src = buildAssetUrl(cfg.assetBaseUrl, "effects", "gemini-cue-tail.png") + suffix;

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
    if (activeExpression && !frameFailed[activeExpression === "crying" ? "sad" : activeExpression]) {
      stage.setAttribute("data-expression", activeExpression);
    } else {
      stage.removeAttribute("data-expression");
    }
    stage.setAttribute("data-blink", isBlinking && !activeExpression && !activeCue && !frameFailed.blink ? "true" : "false");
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

  function stopCue() {
    clearTimeout(cueTimer); cueTimer = null;
    activeCue = null;
    stage.removeAttribute("data-cue");
    stage.removeAttribute("data-sticker-ready");
    stickerImg.style.opacity = "";
    syncVisualState();
  }

  function applyCue(cue, durationMs = 2700) {
    clearTimeout(expressionTimer); expressionTimer = null; activeExpression = null;
    stopCue();
    if (!cue || typeof cue !== "string") { syncVisualState(); return; }
    activeCue = cue;
    stage.setAttribute("data-cue", cue);
    if (cue.startsWith("sticker-")) {
      const name = cue.slice(8);
      if (VALID_STICKERS.has(name) && cfg.assetBaseUrl) {
        const expectedCue = cue;
        stickerImg.src = buildAssetUrl(cfg.assetBaseUrl, "stickers", name + ".png");
        const markReady = () => {
          if (destroyed || activeCue !== expectedCue) return;
          stage.setAttribute("data-sticker-ready", "true");
          stickerImg.style.opacity = "1";
        };
        if (typeof stickerImg.decode === "function") {
          stickerImg.decode().then(markReady).catch(() => {});
        } else {
          markReady();
        }
      }
    }
    syncVisualState();
    if (durationMs > 0) cueTimer = setTimeout(() => { if (!destroyed) stopCue(); }, durationMs);
  }

  function applyScaleAndAppearance() {
    const { width, scaleRatio } = petDimensions();
    const bScale = Number(clamp(scaleRatio, 1, 0.6, 1.6).toFixed(3));
    stage.style.setProperty("--pet-width", width + "px");
    stage.style.setProperty("--pet-scale", String(Number(scaleRatio.toFixed(3))));
    stage.style.setProperty("--pet-bubble-scale", String(bScale));
    stage.style.setProperty("--pet-opacity", String(Number((cfg.opacity / 100).toFixed(3))));
    stage.setAttribute("data-reduced-motion", cfg.reducedMotion ? "true" : "false");
    syncSurfaceMode(); syncVisibility();
  }

  function applyPosition(animateSnap) {
    const { w, h } = viewportSize(), { width, height, scaleRatio } = petDimensions();
    const bScale = clamp(scaleRatio, 1, 0.6, 1.6);
    const c = clampPosition(posX, posY); posX = c.x; posY = c.y;
    if (animateSnap && !cfg.reducedMotion) {
      stage.setAttribute("data-snapping", "true");
      clearTimeout(snapTransitionTimer);
      snapTransitionTimer = setTimeout(() => { snapTransitionTimer = null; stage.removeAttribute("data-snapping"); }, 340);
    } else {
      clearTimeout(snapTransitionTimer); snapTransitionTimer = null; stage.removeAttribute("data-snapping");
    }
    stage.style.transform = `translate3d(${posX}px, ${posY}px, 0)`;
    stage.setAttribute("data-dock", dockedSide || "");
    const petCenterX = posX + width / 2;
    const facingLeft = dockedSide === "left" || (!dockedSide && petCenterX < w / 2);
    currentFacing = facingLeft ? "left" : "right";
    currentMirrored = facingLeft;
    stage.setAttribute("data-facing", currentFacing);
    stage.setAttribute("data-mirrored", facingLeft ? "true" : "false");
    faceEl.style.transform = facingLeft ? "rotateY(180deg)" : "none";
    thinkingDotsEl.style.left = facingLeft ? "1%" : "auto";
    thinkingDotsEl.style.right = facingLeft ? "auto" : "1%";
    thinkingDotsEl.setAttribute("data-tail-dir", facingLeft ? "down-right" : "down-left");
    thinkingDotsEl.setAttribute("data-flipped", facingLeft ? "true" : "false");

    // Viewport-safe oval alignment (accounts for 37px mini overhang on right & 11px star overhang on left)
    const rightNeed = (153 + 40) * bScale;
    const leftNeed = (153 + 14) * bScale;
    const align = petCenterX + rightNeed > w - 4 ? "right" : petCenterX - leftNeed < 4 ? "left" : "center";
    stage.setAttribute("data-align", align);
    const bubbleNeedH = (190 + 54) * bScale;
    const vpos = posY < bubbleNeedH && h - (posY + height) >= bubbleNeedH ? "below" : "above";
    stage.setAttribute("data-vpos", vpos);
  }

  function spawnParticleNode(node, leftPct, topPct, driftPx, risePx, lifeMs) {
    node.style.left = leftPct + "%";
    node.style.top = topPct + "%";
    node.style.setProperty("--drift", driftPx.toFixed(1) + "px");
    node.style.setProperty("--rise", risePx.toFixed(1) + "px");
    particlesEl.append(node);
    const t = setTimeout(() => { particleTimers.delete(t); try { node.remove?.(); } catch {} }, lifeMs);
    particleTimers.add(t);
  }

  function spawnClickEffect(symbol, spread, originLeftPct = 50, originTopPct = 28) {
    if (destroyed || cfg.reducedMotion || paused) return;
    const jitter = (Math.random() - 0.5) * 6.5;
    const leftPct = originLeftPct + spread * 100 + jitter;
    const topPct = originTopPct + Math.random() * 14;
    const drift = spread * 82 + (Math.random() - 0.5) * 17;
    const rise = -35 - Math.random() * 19;
    if (symbol === "♥") {
      const node = mk("span", "pet-particle pet-particle--heart-txt", null, "♥");
      spawnParticleNode(node, leftPct, topPct, drift, rise, 1220);
    } else if (symbol === "✦" && cfg.assetBaseUrl) {
      const node = mk("span", "pet-particle pet-particle--star-candy");
      const img = mk("img", null, { src: buildAssetUrl(cfg.assetBaseUrl, "effects", "click-star-candy.png"), alt: "", draggable: "false" });
      node.append(img);
      spawnParticleNode(node, leftPct, topPct, drift, rise, 1220);
    } else {
      const svg = SVG_EFFECTS[symbol === "✦" ? "sparkle" : symbol] || SVG_EFFECTS.sparkle;
      const node = mk("span", "pet-particle pet-particle--svg");
      node.innerHTML = svg;
      spawnParticleNode(node, leftPct, topPct, drift, rise, 1180);
    }
  }

  let lastBurstAt = -Infinity;
  function triggerAffectionBurst() {
    const now = typeof win.performance?.now === "function" ? win.performance.now() : Date.now();
    if (now - lastBurstAt < 125) return;
    lastBurstAt = now;
    spawnClickEffect("♥", -0.15);
    const t1 = setTimeout(() => { particleTimers.delete(t1); spawnClickEffect("♥", 0.15); }, 50);
    const t2 = setTimeout(() => { particleTimers.delete(t2); spawnClickEffect("♥", 0.015); }, 110);
    particleTimers.add(t1); particleTimers.add(t2);
    if (Math.random() < 0.10) spawnClickEffect("✦", Math.random() < 0.5 ? -0.19 : 0.19);
  }

  function spawnParticles(type, count) {
    if (destroyed || cfg.reducedMotion || paused) return;
    if (type === "heart") {
      const spreads = count >= 3 ? [-0.15, 0.15, 0.015] : [-0.1, 0.1];
      for (let i = 0; i < Math.min(count || 2, spreads.length); i++) spawnClickEffect("♥", spreads[i]);
      return;
    }
    const svg = SVG_EFFECTS[type]; if (!svg) return;
    for (let i = 0; i < Math.min(4, Math.max(1, count || 1)); i++) {
      const p = mk("span", "pet-particle pet-particle--svg"); p.innerHTML = svg;
      spawnParticleNode(p, 20 + Math.random() * 60, 14 + Math.random() * 24, (Math.random() - 0.5) * 28, -32 - Math.random() * 14, 1180);
    }
  }

  function setQuotaRow(slot, val, tooltip) {
    const known = typeof val === "number" && Number.isFinite(val);
    const pct = known ? Math.max(0, Math.min(100, val)) : null;
    const level = !known ? "unknown" : pct <= 10 ? "critical" : pct <= 30 ? "low" : "normal";
    slot.pctEl.textContent = known ? Math.round(pct) + "%" : "—";
    slot.pctEl.setAttribute("data-level", level);
    slot.track.setAttribute("data-known", known ? "true" : "false");
    slot.track.setAttribute("data-level", level);
    slot.fill.style.width = known ? pct + "%" : "100%";
    if (known) slot.track.setAttribute("aria-valuenow", String(Math.round(pct)));
    else slot.track.removeAttribute("aria-valuenow");
    if (tooltip) { slot.label.setAttribute("title", tooltip); slot.track.setAttribute("title", tooltip); }
    else { slot.label.removeAttribute("title"); slot.track.removeAttribute("title"); }
  }

  function resolveLatestContextInfo() {
    const latest = petUsage.latest;
    const tokens = latest?.tokens || null;
    const input = tokens && typeof tokens.input === "number" ? tokens.input : null;
    const cache = tokens && typeof tokens.cache === "number" ? tokens.cache : null;
    const output = tokens && typeof tokens.output === "number" ? tokens.output : null;
    const context = typeof latest?.contextUsed === "number" && Number.isFinite(latest.contextUsed) && latest.contextUsed > 0
      ? latest.contextUsed
      : (input !== null && cache !== null ? input + cache : null);
    const limit = typeof latest?.contextLimit === "number" && latest.contextLimit > 0
      ? latest.contextLimit
      : (/gemini|orchestrator/i.test(latest?.model || "") ? 512000 : null);
    const load = typeof latest?.usedPercent === "number" && Number.isFinite(latest.usedPercent)
      ? Math.max(0, Math.min(100, latest.usedPercent))
      : (context !== null && limit ? Math.min(100, (100 * context) / limit) : null);
    return { tokens, input, cache, output, total: tokens?.total ?? (context !== null ? context + (output || 0) : null), context, limit, load };
  }

  function hideAllPagePanels() {
    for (const el of [quotaEl, valueEl, detailEl, historyEl, cachePanelEl]) {
      el.hidden = true; el.setAttribute("hidden", "");
    }
  }
  function showEl(el) { el.hidden = false; el.removeAttribute("hidden"); }

  function renderBubbleContent() {
    const pageKey = noticeState ? "notice" : selectedPage;
    bubbleEl.setAttribute("data-page", pageKey);
    bubbleEl.setAttribute("data-tone", noticeState?.tone || currentBubbleTone || "normal");
    navPageEl.textContent = (BUBBLE_PAGES.indexOf(selectedPage) + 1) + " / " + BUBBLE_PAGES.length;
    hideAllPagePanels();
    valueEl.removeAttribute("title");
    bubbleTitle.removeAttribute("data-clickable");
    bubbleTitle.removeAttribute("title");
    metaEl.textContent = "";
    detailEl.textContent = "";

    if (noticeState) {
      bubbleTitle.textContent = noticeState.title || "喵言喵语";
      showEl(valueEl);
      valueEl.textContent = noticeState.body || "";
      if (noticeState.detail) { showEl(detailEl); detailEl.textContent = noticeState.detail; }
      metaEl.textContent = noticeState.meta || "";
      currentBubbleText = noticeState.body || "";
      currentBubbleMeta = noticeState.meta || noticeState.detail || "";
      return;
    }

    const ctx = resolveLatestContextInfo();

    if (selectedPage === "quota") {
      showEl(quotaEl);
      const groups = latestQuota?.groups || [];
      const nowMs = Date.now();
      let g = null;
      if (groups.length) {
        quotaPoolIdx = ((quotaPoolIdx % groups.length) + groups.length) % groups.length;
        g = groups[quotaPoolIdx];
        bubbleTitle.textContent = g.name || "Gemini Models";
        if (groups.length > 1) {
          bubbleTitle.setAttribute("data-clickable", "true");
          bubbleTitle.setAttribute("title", `点击切换模型池 (${quotaPoolIdx + 1}/${groups.length})`);
        }
      } else {
        bubbleTitle.textContent = "Gemini Models";
      }
      const r5 = g?.fiveHour?.resetAt ? formatResetCountdown(g.fiveHour.resetAt, nowMs) : "";
      const rw = g?.weekly?.resetAt ? formatResetCountdown(g.weekly.resetAt, nowMs) : "";
      setQuotaRow(quota5h, g?.fiveHour?.remaining ?? null, r5 ? `5 小时窗口 · ${r5}` : "");
      setQuotaRow(quotaWeekly, g?.weekly?.remaining ?? null, rw ? `1 周窗口 · ${rw}` : "");
      setQuotaRow(quotaCtx, ctx.load, ctx.context !== null && ctx.limit ? `上下文 ${compactNum(ctx.context)} / ${compactNum(ctx.limit)}` : "");
      currentBubbleText = currentTalkLine || bubbleTitle.textContent;
      currentBubbleMeta = r5 || rw || "";
      return;
    }

    if (selectedPage === "talk") {
      bubbleTitle.textContent = "喵言喵语";
      if (!currentTalkLine) currentTalkLine = pickLine(activeExpression || persistentState);
      showEl(valueEl);
      valueEl.textContent = currentTalkLine;
      const len = Array.from(currentTalkLine).length;
      valueEl.style.setProperty("--talk-font", (len > 27 ? 16 : len > 19 ? 18 : 22) + "px");
      metaEl.textContent = "点气泡换句 · 点挂件看额度";
      currentBubbleText = currentTalkLine;
      currentBubbleMeta = metaEl.textContent;
      return;
    }

    if (selectedPage === "today") {
      bubbleTitle.textContent = "今日用量 · 本机";
      const t = petUsage.todayTokens || { prompt: 0, cache: 0, output: 0, total: 0 };
      showEl(valueEl);
      valueEl.textContent = compactNum(t.total);
      valueEl.setAttribute("title", fmtInt(t.total));
      showEl(detailEl);
      detailEl.textContent = `输入 ${compactNum(t.prompt)} · 缓存 ${compactNum(t.cache)} · 输出 ${compactNum(t.output)}`;
      metaEl.textContent = `${petUsage.todaySteps || 0} 个模型步骤 · 本机只读日志`;
      currentBubbleText = valueEl.textContent;
      currentBubbleMeta = detailEl.textContent;
      return;
    }

    if (selectedPage === "latest") {
      bubbleTitle.textContent = "近 15 天用量";
      showEl(historyEl);
      const sig = JSON.stringify(petUsage.activity || {});
      if (chartSignature !== sig) {
        tokenChartEl.innerHTML = renderDailyTokenChart(petUsage.activity);
        chartSignature = sig;
      }
      tokenContextEl.textContent =
        "最近步骤上下文 · " + compactNum(ctx.total) + (ctx.limit && ctx.total !== null ? " / " + compactNum(ctx.limit) + "（估）" : "");
      currentBubbleText = bubbleTitle.textContent;
      currentBubbleMeta = tokenContextEl.textContent;
      return;
    }

    if (selectedPage === "cache") {
      bubbleTitle.textContent = "缓存与上下文";
      showEl(cachePanelEl);
      const hitPct = ctx.context > 0 && ctx.cache !== null ? Math.round((ctx.cache / ctx.context) * 100) + "%" : "—";
      cacheRatioEl.textContent = "缓存命中 " + hitPct;
      cacheContextEl.textContent = "上下文 " + compactNum(ctx.context) + (ctx.limit && ctx.context !== null ? " / " + compactNum(ctx.limit) + "（估）" : "");
      const scale = ctx.context !== null && ctx.limit ? ctx.limit : (ctx.total > 0 ? ctx.total : null);
      cacheTrackEl.setAttribute("aria-label", "Token 分布 · " + (scale ? "按估算容量" : "容量未知"));
      const parts = [["input", "新输入"], ["cache", "缓存读取"], ["output", "输出"]];
      while (cacheTrackEl.childNodes.length) cacheTrackEl.childNodes[0].remove?.();
      for (const [id, lbl] of parts) {
        const val = ctx.tokens ? ctx.tokens[id] : null;
        const seg = mk("span", null, { "data-kind": id, title: `${lbl} ${compactNum(val)}` });
        seg.style.width = (scale && typeof val === "number" ? Math.min(100, (100 * val) / scale) : 0) + "%";
        cacheTrackEl.append(seg);
        if (cacheNums[id]) cacheNums[id].textContent = compactNum(val);
      }
      currentBubbleText = cacheRatioEl.textContent;
      currentBubbleMeta = cacheContextEl.textContent;
    }
  }

  function closeBubble() {
    clearTimeout(bubbleTimer); bubbleTimer = null;
    bubbleOpen = false;
    bubbleEl.setAttribute("data-open", "false");
    bubbleEl.setAttribute("aria-hidden", "true");
  }

  function armBubbleAutoHide(ms = 6500) {
    clearTimeout(bubbleTimer); bubbleTimer = null;
    if (!bubbleOpen || ms <= 0) return;
    bubbleTimer = setTimeout(() => {
      if (destroyed || !bubbleOpen) return;
      if (bubbleHover || bubbleFocus) { armBubbleAutoHide(ms); return; }
      closeBubble();
    }, ms);
    bubbleTimer?.unref?.();
  }

  function openBubble(autoHideMs = 6500) {
    if (destroyed || !cfg.showBubbles) return;
    syncSurfaceMode();
    renderBubbleContent();
    bubbleOpen = true;
    bubbleEl.setAttribute("data-open", "true");
    bubbleEl.setAttribute("aria-hidden", "false");
    armBubbleAutoHide(autoHideMs);
  }

  function chooseTalkLine(kind = "idle", customText = null) {
    const line = typeof customText === "string" && customText ? customText : pickLine(kind);
    currentTalkLine = line;
    const cue = reactionMap[line];
    if (cue) applyCue(cue, 2700);
    return { line, cue: cue || null };
  }

  function selectPage(pageOrDelta, opts = {}) {
    clearTimeout(noticeTimer); noticeTimer = null; noticeState = null;
    if (typeof pageOrDelta === "number") {
      const idx = BUBBLE_PAGES.indexOf(selectedPage);
      selectedPage = BUBBLE_PAGES[(idx + pageOrDelta + BUBBLE_PAGES.length) % BUBBLE_PAGES.length];
    } else if (BUBBLE_PAGES.includes(pageOrDelta)) {
      selectedPage = pageOrDelta;
    }
    saveSelectedPage();
    if (selectedPage === "talk") {
      chooseTalkLine(opts.quipKind || "idle", opts.text || null);
    } else {
      stopCue();
    }
    if (selectedPage === "quota") {
      fetchQuotaSnapshot(Boolean(opts.refresh)).catch(() => {});
      fetchPetSummary(Boolean(opts.refresh)).catch(() => {});
    } else if (selectedPage === "today" || selectedPage === "latest" || selectedPage === "cache") {
      fetchPetSummary(Boolean(opts.refresh)).catch(() => {});
    }
    if (opts.open !== false && (cfg.showBubbles || opts.force)) {
      openBubble(typeof opts.durationMs === "number" ? opts.durationMs : 6500);
    } else if (bubbleOpen) {
      renderBubbleContent();
      armBubbleAutoHide(6500);
    }
    return selectedPage;
  }

  function showNotice(title, body, opts = {}) {
    if (destroyed || (!cfg.showBubbles && !opts.force)) return;
    clearTimeout(noticeTimer); noticeTimer = null;
    currentBubbleTone = opts.tone || "normal";
    noticeState = { title: title || "喵言喵语", body: String(body || ""), detail: String(opts.detail || ""), meta: String(opts.meta || ""), tone: currentBubbleTone };
    syncSurfaceMode();
    renderBubbleContent();
    bubbleOpen = true;
    bubbleEl.setAttribute("data-open", "true");
    bubbleEl.setAttribute("aria-hidden", "false");
    const ms = typeof opts.durationMs === "number" ? opts.durationMs : 4600;
    if (ms > 0) {
      noticeTimer = setTimeout(() => { noticeTimer = null; noticeState = null; if (bubbleOpen) renderBubbleContent(); }, ms);
      armBubbleAutoHide(ms);
    } else {
      clearTimeout(bubbleTimer); bubbleTimer = null;
    }
  }

  async function fetchQuotaSnapshot(forceRefresh) {
    const fetchFn = getFetchFn();
    if (destroyed || !cfg.sidecarBaseUrl || !fetchFn) return latestQuota;
    if (!forceRefresh && latestQuota?.groups?.length && Date.now() - quotaFetchedAt < 10000) return latestQuota;
    quotaLoading = true;
    if (bubbleOpen && selectedPage === "quota") renderBubbleContent();
    let nextQuota = null;
    const params = forceRefresh ? { force: "1" } : null;
    for (const ep of ["/api/maomao/quota", "/api/maomao/telemetry"]) {
      try {
        const res = await fetchFn(buildApiUrl(cfg, ep, ep === "/api/maomao/quota" ? params : null), { cache: "no-store" });
        if (res?.ok) {
          const json = await res.json();
          const parsed = normalizeQuotaSnapshot(json);
          if (parsed?.groups?.length) { nextQuota = parsed; break; }
        }
      } catch {}
    }
    quotaLoading = false;
    if (destroyed) return latestQuota;
    if (nextQuota) applyFreshQuota(nextQuota);
    if (bubbleOpen && selectedPage === "quota") renderBubbleContent();
    return latestQuota;
  }

  async function fetchPetSummary(forceRefresh) {
    const fetchFn = getFetchFn();
    if (destroyed || !cfg.sidecarBaseUrl || !fetchFn) return petUsage;
    const cid = detectConversationId();
    const convChanged = Boolean(cid && cid !== activeConversationId);
    if (convChanged) {
      activeConversationId = cid;
      petUsage.latest = null;
    }
    if (!forceRefresh && !convChanged && petSummaryFetchedAt > 0 && Date.now() - petSummaryFetchedAt < 12000) return petUsage;
    try {
      const params = { includeQuota: "0" };
      if (forceRefresh) params.force = "1";
      if (cid) { params.conversationId = cid; params.strict = "1"; }
      const url = buildApiUrl(cfg, "/api/maomao/pet-summary", params);
      const res = await fetchFn(url, { cache: "no-store" });
      if (res?.ok) {
        const j = await res.json();
        if (!destroyed && j && typeof j === "object") {
          // 若请求期间用户切换了会话，丢弃旧会话的 latest 防止串台
          const curCid = detectConversationId();
          if (j.todayTokens) petUsage.todayTokens = j.todayTokens;
          if (typeof j.todaySteps === "number") petUsage.todaySteps = j.todaySteps;
          if (!cid || !curCid || curCid === cid) {
            if ("latest" in j) petUsage.latest = j.latest || null;
          }
          if (j.activity) petUsage.activity = j.activity;
          petSummaryFetchedAt = Date.now();
          if (bubbleOpen) renderBubbleContent();
        }
      }
    } catch {}
    return petUsage;
  }

  const isLatestQuotaLow = () => Boolean(latestQuota?.groups?.some((g) => (typeof g.fiveHour?.remaining === "number" && g.fiveHour.remaining <= 15) || (typeof g.weekly?.remaining === "number" && g.weekly.remaining <= 15)));

  function showQuota(opts) {
    if (destroyed) return null;
    const o = opts && typeof opts === "object" ? opts : {};
    const low = isLatestQuotaLow();
    const quip = typeof o.text === "string" && o.text ? o.text : pickLine(o.quipKind || (low ? "warning" : "idle"));
    currentTalkLine = quip;
    currentBubbleTone = o.tone || (low ? "warning" : "normal");
    selectPage("quota", { refresh: Boolean(o.refresh), durationMs: typeof o.durationMs === "number" ? o.durationMs : 6500, force: o.force !== false });
    return { mode: "quota", page: "quota", text: quip, quota: latestQuota };
  }

  function setTransient(st, ms) {
    clearTimeout(transientTimer); transientTimer = null; transientState = st; syncVisualState();
    if (ms > 0) transientTimer = setTimeout(() => { transientState = null; syncVisualState(); }, ms);
  }
  function setExpression(expr, ms) {
    stopCue();
    clearTimeout(expressionTimer); expressionTimer = null;
    activeExpression = expr || null;
    syncVisualState();
    if (expr && ms > 0) expressionTimer = setTimeout(() => { activeExpression = null; syncVisualState(); }, ms);
  }

  function triggerQuip(kind, opts) {
    if (destroyed) return null;
    const o = opts && typeof opts === "object" ? opts : {};
    const k = typeof kind === "string" && kind ? kind : "idle";
    if (k === "quota") { triggerAffectionBurst(); return showQuota(o); }
    const rk = k === "random" ? (Math.random() < 0.7 ? "idle" : "proud") : k;
    const text = typeof o.text === "string" && o.text ? o.text : pickLine(rk);
    const mappedCue = reactionMap[text] || null;
    let tone = o.tone || "normal", expr = o.expression || null, effect = o.effect || null;
    if (rk === "proud" || rk === "success") { expr = expr || "proud"; effect = effect || "sparkle"; setTransient("success", 720); }
    else if (rk === "sad" || rk === "crying" || rk === "error" || rk === "warning") { expr = expr || "sad"; effect = effect || "teardrop"; tone = rk === "error" ? "error" : "warning"; }
    else if (rk === "thinking") tone = "thinking";
    else if (rk === "petting") { effect = effect || "heart"; setTransient("petting", 1600); }
    else if (!mappedCue) effect = effect || "heart";

    if (mappedCue && !expr) {
      applyCue(mappedCue, o.expressionMs || 2700);
    } else if (expr) {
      setExpression(expr, o.expressionMs || 3200);
    }
    if (effect) spawnParticles(effect, rk === "petting" ? 3 : 2);

    if (o.showQuota) {
      currentTalkLine = text;
      selectPage("quota", { durationMs: typeof o.durationMs === "number" ? o.durationMs : 6500, force: o.force !== false });
    } else if (o.meta || o.detail || o.title || rk === "warning" || rk === "error" || rk === "thinking") {
      currentTalkLine = text;
      showNotice(o.title || (rk === "warning" ? "额度提醒" : rk === "error" ? "状态提醒" : "喵言喵语"), text, {
        detail: o.detail || "",
        meta: o.meta || "",
        tone,
        durationMs: typeof o.durationMs === "number" ? o.durationMs : 4600,
        force: o.force !== false,
      });
    } else {
      currentTalkLine = text;
      clearTimeout(noticeTimer); noticeTimer = null; noticeState = null;
      selectedPage = "talk";
      currentBubbleTone = tone;
      saveSelectedPage();
      if (cfg.showBubbles || o.force !== false) openBubble(typeof o.durationMs === "number" ? o.durationMs : 6500);
    }
    return { kind: rk, text, expression: activeExpression, cue: activeCue, tone, page: noticeState ? "notice" : selectedPage };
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
      if (!activeExpression && !activeCue && !frameFailed.blink && (effectiveState() === "idle" || effectiveState() === "thinking")) {
        isBlinking = true; syncVisualState();
        blinkOffTimer = setTimeout(() => { isBlinking = false; syncVisualState(); scheduleBlink(); }, 135);
        blinkOffTimer?.unref?.();
      } else scheduleBlink();
    }, 2800 + Math.floor(Math.random() * 3400));
    blinkTimer?.unref?.();
  }

  // Bubble & Toolbar Interactions (exact upstream behavior + explicit close button)
  function dismissBubble(e) {
    e?.stopPropagation?.();
    e?.preventDefault?.();
    clearTimeout(noticeTimer);
    noticeTimer = null;
    noticeState = null;
    try { bubbleCloseBtn.blur?.(); } catch {}
    bubbleHover = false;
    bubbleFocus = false;
    closeBubble();
  }
  on(bubbleCloseBtn, "pointerdown", (e) => { e?.stopPropagation?.(); });
  on(bubbleCloseBtn, "click", dismissBubble);
  on(navPrevBtn, "click", (e) => { e.stopPropagation?.(); navPrevBtn.blur?.(); selectPage(-1); });
  on(navNextBtn, "click", (e) => { e.stopPropagation?.(); navNextBtn.blur?.(); selectPage(1); });
  on(bubbleTitle, "click", (e) => {
    if (selectedPage === "quota" && !noticeState && (latestQuota?.groups?.length || 0) > 1) {
      e.stopPropagation?.();
      quotaPoolIdx++;
      renderBubbleContent();
      armBubbleAutoHide(6500);
    }
  });

  function activateMiniGemini() {
    if (!cfg.reducedMotion && !paused) {
      try {
        bubbleMiniImg.getAnimations?.().forEach((a) => a.cancel());
        bubbleMiniImg.animate?.([{ rotate: "0deg" }, { rotate: "-10deg" }, { rotate: "9deg" }, { rotate: "0deg" }], { duration: 390 });
      } catch {}
      for (const spread of [-0.18, 0, 0.18]) spawnClickEffect("♥", spread, 74, -28);
    }
    selectPage("cache", { force: true, refresh: false });
  }
  on(bubbleMiniImg, "click", (e) => { e.stopPropagation?.(); activateMiniGemini(); });
  on(bubbleMiniImg, "keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault?.(); e.stopPropagation?.(); activateMiniGemini(); } });

  on(bubbleEl, "click", (e) => {
    if (e?.target?.closest?.("button,nav,.pet-bubble-mini")) return;
    if (selectedPage === "quota" && !noticeState && e?.target === bubbleTitle && (latestQuota?.groups?.length || 0) > 1) return;
    e.stopPropagation?.();
    if (noticeState) {
      selectPage("talk", { force: true });
      return;
    }
    if (selectedPage === "quota") {
      selectPage(1);
    } else if (selectedPage === "talk") {
      chooseTalkLine("idle");
      renderBubbleContent();
      armBubbleAutoHide(6500);
    }
  });

  on(bubbleEl, "pointerenter", () => { bubbleHover = true; clearTimeout(bubbleTimer); bubbleTimer = null; });
  on(bubbleEl, "pointerleave", () => { bubbleHover = false; if (bubbleOpen) armBubbleAutoHide(6500); });
  on(bubbleEl, "focusin", () => { bubbleFocus = true; clearTimeout(bubbleTimer); bubbleTimer = null; });
  on(bubbleEl, "focusout", () => { bubbleFocus = false; if (bubbleOpen) armBubbleAutoHide(6500); });

  // Drag & Click (window drag listeners bound ONLY during active drag!)
  let dragCtx = null, clickStreak = 0, lastClickAt = 0, hoverStrokeCount = 0, lastHoverAt = 0, lastPettingAt = 0;
  let winDragBound = false;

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
    hoverStrokeCount = now - lastHoverAt < 250 ? hoverStrokeCount + 1 : 1;
    lastHoverAt = now;
    if (hoverStrokeCount > 16 && now - lastPettingAt > 12000) {
      hoverStrokeCount = 0; lastPettingAt = now;
      triggerQuip("petting", { force: false });
    }
  });

  function finishPointer(canceled) {
    if (!dragCtx) return;
    const ctx = dragCtx; dragCtx = null;
    unbindWinDrag();
    try { if (ctx.pointerId !== undefined) hitEl.releasePointerCapture?.(ctx.pointerId); } catch {}
    stage.removeAttribute("data-pressed");
    playSound("release");
    setTransient("release", 560);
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
    stopCue();
    triggerAffectionBurst();
    if (clickStreak >= 4) {
      clickStreak = 0;
      setTransient("petting", 1600);
      applyCue("pet", 2700);
      showQuota({ quipKind: "petting", refresh: true, force: false });
      return;
    }
    let quipKind = isLatestQuotaLow() ? "warning" : "idle";
    if (Math.random() < cfg.quipProbability) {
      const isProud = Math.random() < 0.5;
      setExpression(isProud ? "proud" : "crying", 3200);
      quipKind = isProud ? "proud" : "crying";
    }
    showQuota({ quipKind, refresh: true, force: false });
  }

  on(hitEl, "pointerup", () => finishPointer(false));
  on(hitEl, "pointercancel", () => finishPointer(true));
  on(hitEl, "lostpointercapture", () => finishPointer(true));
  on(hitEl, "keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault?.(); playSound("press"); setTransient("release", 560);
      triggerAffectionBurst(); showQuota({ refresh: true, force: false });
    }
  });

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

  function handleTelemetryPayload(raw, justFinished, requestedCid) {
    if (destroyed || !raw || typeof raw !== "object") return;
    const data = raw.telemetry && typeof raw.telemetry === "object" ? raw.telemetry : raw;
    const parsedQuota = normalizeQuotaSnapshot(raw.quota || raw.quotas || data.quota || data.quotas);
    if (parsedQuota?.groups?.length) {
      if (applyFreshQuota(parsedQuota) && bubbleOpen && selectedPage === "quota") renderBubbleContent();
    }
    const curCid = detectConversationId();
    if (!requestedCid || !curCid || curCid === requestedCid) {
      if (data.latestStep && typeof data.latestStep === "object") {
        const ctx = data.context && typeof data.context === "object" ? data.context : null;
        petUsage.latest = {
          conversationId: data.conversationId || requestedCid || "",
          model: data.latestStep.model || data.model || "",
          timestampMs: data.latestStep.timestampMs ?? null,
          tokens: data.latestStep.tokens || null,
          contextUsed: ctx && Number.isFinite(ctx.usedTokens) && ctx.usedTokens > 0 ? ctx.usedTokens : data.latestStep.contextUsed,
          contextLimit: ctx && Number.isFinite(ctx.maxTokens) && ctx.maxTokens > 0 ? ctx.maxTokens : data.latestStep.contextLimit,
          usedPercent: ctx && typeof ctx.usedPercent === "number" && Number.isFinite(ctx.usedPercent) ? ctx.usedPercent : null,
          compactedPending: Boolean(ctx && ctx.compactedPending),
        };
        if (bubbleOpen && (selectedPage === "quota" || selectedPage === "cache" || selectedPage === "latest")) renderBubbleContent();
      }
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
    const fetchFn = getFetchFn();
    if (destroyed || paused || !cfg.enabled || !cfg.sidecarBaseUrl || !fetchFn) return;
    const cid = detectConversationId();
    const params = cid ? { conversationId: cid, strict: "1" } : null;
    const url = buildApiUrl(cfg, "/api/maomao/telemetry", params);
    if (!url) return;
    try { fetchFn(url, { cache: "no-store" })?.then?.((r) => (r?.ok ? r.json() : null))?.then?.((j) => handleTelemetryPayload(j, justFinished, cid))?.catch?.(() => {}); } catch {}
  }
  function scheduleTelemetryPolling() {
    clearInterval(telemetryTimer); telemetryTimer = null;
    if (!destroyed && !paused && cfg.enabled && cfg.sidecarBaseUrl) {
      telemetryTimer = setInterval(() => fetchTelemetryOnce(false), cfg.telemetryPollMs);
      telemetryTimer?.unref?.();
    }
  }

  function checkHostState() {
    if (destroyed || paused || !cfg.enabled) return;
    syncVisibility();
    const running = detectAgentRunning();
    if (running && !agentRunning) {
      agentRunning = true; runningStartedAt = Date.now(); persistentState = "thinking"; activeExpression = null; stopCue(); syncVisualState();
      if (cfg.showBubbles) showNotice("思考中…", "别催，在长脑子了", { tone: "thinking", durationMs: 0, force: false });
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
    const curPage = noticeState ? "notice" : selectedPage;
    return {
      applied: !destroyed && Boolean(host.isConnected), enabled: cfg.enabled, rev: PET_REV, owner: cfg.owner,
      state: effectiveState(), expression: activeExpression, cue: activeCue, paused, scale: cfg.scale,
      bubbleScale: Number(clamp(scaleRatio, 1, 0.6, 1.6).toFixed(3)), width, height, x: posX, y: posY,
      dock: cfg.dock, dockedSide, snap: cfg.snap, facing: currentFacing, mirrored: currentMirrored,
      surfaceMode: currentSurfaceMode, bubbleOpen, bubbleMode: curPage, bubblePage: selectedPage,
      bubbleText: currentBubbleText, bubbleMeta: currentBubbleMeta, bubbleTone: currentBubbleTone,
      quota: latestQuota, soundEnabled: cfg.soundEnabled, soundPack: cfg.soundPack, volume: cfg.volume,
      fallbackSvg: stage.getAttribute("data-fallback") === "svg",
    };
  }

  function destroy() {
    if (destroyed) return { removed: true };
    destroyed = true;
    clearBlinkTimers();
    clearTimeout(bubbleTimer); clearTimeout(noticeTimer); clearTimeout(expressionTimer); clearTimeout(cueTimer); clearTimeout(transientTimer);
    clearInterval(telemetryTimer); clearTimeout(obsDebounceTimer); clearTimeout(idleRetryTimer); clearTimeout(snapTransitionTimer);
    for (const pt of particleTimers) clearTimeout(pt);
    particleTimers.clear();
    bubbleTimer = noticeTimer = expressionTimer = cueTimer = transientTimer = telemetryTimer = obsDebounceTimer = idleRetryTimer = snapTransitionTimer = null;
    try { mutObserver?.disconnect(); } catch {} mutObserver = null;
    try { themeObserver?.disconnect(); } catch {} themeObserver = null;
    unbindWinDrag(); stopAudio(); audioPool.clear();
    for (const off of cleanups) { try { off(); } catch {} }
    cleanups.length = 0;
    try { host.remove?.(); } catch {}
    if (win[GLOBAL_KEY] === api) delete win[GLOBAL_KEY];
    return { removed: true };
  }

  const api = {
    rev: PET_REV, owner: cfg.owner, lastSeen: Date.now(),
    touch() { api.lastSeen = Date.now(); return true; },
    update, triggerQuip, showQuota, setPage: selectPage, setPosition, status, destroy,
  };
  win[GLOBAL_KEY] = api;
  loadCharacterAssets(false); applyScaleAndAppearance(); applyPosition(false); syncVisualState(); updatePausedState();
  if (!paused) { scheduleBlink(); scheduleTelemetryPolling(); checkHostState(); }
  return status();
}

module.exports = { installEmbeddedPet, EMBEDDED_PET_REV, EMBEDDED_PET_GLOBAL_KEY, EMBEDDED_PET_ASSETS };
