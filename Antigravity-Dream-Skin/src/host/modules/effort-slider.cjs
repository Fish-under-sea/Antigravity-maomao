"use strict";

/**
 * Pure MIT clean-room Reasoning Effort Starlight Capsule Slider & Faceted Crystal Bar.
 * CRITICAL INVARIANT: Never translate model names or reasoning effort tier labels.
 */
function installEffortSlider(config) {
  const KEY = "__agyMaomaoEffortSlider";
  const REV = 7;
  const STYLE_ID = "agy-maomao-effort-slider-style";

  function normalizeConfig(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const sub = src.effortSlider && typeof src.effortSlider === "object" ? src.effortSlider : src;
    return {
      owner: typeof src.owner === "string" && src.owner ? src.owner : "antigravity-star-suite",
      enabled: sub.enabled !== false,
      rememberPerModel: sub.rememberPerModel !== false,
      crystalOrchestrator: sub.crystalOrchestrator !== false,
      themeStyle: (src.themeStyle || src.glass?.themeStyle) === "official" ? "official" : "star-neko",
      mode: sub.mode === "force" || sub.mode === "off" ? sub.mode : "auto",
      storageKey: typeof sub.storageKey === "string" && sub.storageKey ? sub.storageKey : "maomao_effort_memory_v1",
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

  const EFFORT_ORDER = ["off", "minimal", "low", "medium", "high", "xhigh", "max"];
  const EFFORT_LABELS = { off: "Off", minimal: "Minimal", low: "Low", medium: "Medium", high: "High", xhigh: "Extra High", max: "Max" };
  const EFFORT_RANK = [
    { key: "off", re: /^off$/i }, { key: "minimal", re: /^minimal$/i }, { key: "low", re: /^low$/i },
    { key: "medium", re: /^medium$/i }, { key: "high", re: /^high$/i },
    { key: "xhigh", re: /^(?:extra[\s-]*high|xhigh|extra)$/i }, { key: "max", re: /^max$/i },
  ];
  const AUTO_ORCH_RE = /\b(orchestrator|auto)\b/i;

  let active = true, observer = null, themeAttrObs = null, scanTimer = 0;
  let lastCssKey = "", lastTriggerLabel = "", cachedEditableEl = null;
  const mountedPopups = new Map(), docListeners = [];

  const addDocListener = (t, type, fn, opts) => {
    if (t?.addEventListener) { t.addEventListener(type, fn, opts); docListeners.push([t, type, fn, opts]); }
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
  const detectIsGlass = () => {
    try { return Boolean(document.documentElement?.classList?.contains?.("agy-dream-active-v2") || document.getElementById?.("agy-dream-wallpaper-v2")); } catch { return false; }
  };
  const detectSurfaceMode = () => { const d = detectHostDark(), g = detectIsGlass(); return g ? (d ? "glass-dark" : "glass-light") : (d ? "dark" : "light"); };

  function hasExternalSlider() {
    try {
      return Boolean(window.__agEffortSlider || window.__obsidianEffortSlider || window.AntigravityCodexEffortSlider ||
        document.querySelector?.("[data-effort-slider]:not([data-maomao-effort]), .ag-effort-slider, #ag-effort-slider, .ces-ag-section, .ces-root"));
    } catch { return false; }
  }

  function readMemory() {
    try {
      const raw = window.localStorage?.getItem?.(cfg.storageKey);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch { return {}; }
  }
  function writeMemory(modelKey, effortLabel) {
    if (!cfg.rememberPerModel || !modelKey || !effortLabel) return;
    try {
      if (!window.localStorage) return;
      const map = readMemory();
      map[modelKey] = effortLabel;
      const keys = Object.keys(map);
      for (let i = 0; i < keys.length - 48; i++) delete map[keys[i]];
      window.localStorage.setItem(cfg.storageKey, JSON.stringify(map));
    } catch {}
  }

  const EFFORT_ALIASES = {
    off: "off", "关闭": "off", minimal: "minimal", min: "minimal", "极低": "minimal", "最低": "minimal",
    low: "low", "低": "low", medium: "medium", med: "medium", "中": "medium", "中等": "medium",
    high: "high", "高": "high", xhigh: "xhigh", "extra high": "xhigh", "extra-high": "xhigh", extra: "xhigh", "极高": "xhigh", "超高": "xhigh",
    max: "max", maximum: "max", "最高": "max", "最大": "max",
  };
  const normalizeEffortKey = (raw) => EFFORT_ALIASES[String(raw || "").replace(/[✓✔•·()（）]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase()] || "";
  const formatEffortLabel = (k, fb) => EFFORT_LABELS[normalizeEffortKey(k)] || String(fb || k || "").trim() || "Auto";
  const normalizeBaseSlug = (n) => String(n || "").toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "");
  const isOrchestratorOption = (opt) => Boolean(opt && typeof opt === "object" && (String(opt.modelId || opt.id || "").toLowerCase().includes("orchestrator") || /^orchestrator\b/i.test(String(opt.label || "").trim())));

  function parseModelLabel(label) {
    const s = String(label || "").replace(/\s+/g, " ").trim();
    if (!s) return null;
    const paren = /^(.+?)\s*[(\（]([^()\（\）]+)[)\）]\s*$/.exec(s);
    if (paren) {
      const key = normalizeEffortKey(paren[2].trim());
      return { base: paren[1].trim(), effortKey: key, effortLabel: key ? EFFORT_LABELS[key] : paren[2].trim(), isKnownEffort: Boolean(key) };
    }
    const tail = /^(.+?)\s+(Extra[\s-]+High|XHigh|Minimal|Medium|High|Low|Off|Max|Auto|Thinking|极高|超高|最高|最大|极低|最低|中等|关闭|高|中|低)\s*$/i.exec(s);
    if (tail) {
      const key = normalizeEffortKey(tail[2].trim());
      return { base: tail[1].trim(), effortKey: key, effortLabel: key ? EFFORT_LABELS[key] : tail[2].trim(), isKnownEffort: Boolean(key) };
    }
    return { base: s, effortKey: "", effortLabel: "", isKnownEffort: false };
  }
  const extractBaseModelName = (raw) => parseModelLabel(raw)?.base || String(raw || "").trim();

  function getCurrentModelLabel() {
    try {
      const trig = document.querySelector?.('[data-testid="model-selector-trigger"]');
      if (!trig) return "";
      const attr = trig.getAttribute?.("data-model-label");
      return (attr && attr.trim()) || String(trig.textContent || "").replace(/\s+/g, " ").trim();
    } catch { return ""; }
  }

  function getReactFiber(el) {
    if (!el || typeof el !== "object") return null;
    try {
      for (const k of Object.keys(el)) if (k.startsWith("__reactFiber$") || k.startsWith("__reactInternalInstance$")) return el[k] || null;
    } catch {}
    return null;
  }

  function addEntryToEffortGroup(indexMap, baseName, effortKey, opt) {
    const slug = baseName && effortKey && opt ? normalizeBaseSlug(baseName) : "";
    if (!slug) return;
    let rec = indexMap.get(slug);
    if (!rec) { rec = { baseName, byEffort: new Map() }; indexMap.set(slug, rec); }
    if (!rec.byEffort.has(effortKey)) rec.byEffort.set(effortKey, opt);
  }

  function buildNormalizedEffortIndex(rawEffortIndex, modelOptions) {
    const indexMap = new Map();
    if (rawEffortIndex instanceof Map) {
      rawEffortIndex.forEach((val, rawKey) => {
        if (!val) return;
        const pairs = val instanceof Map ? Array.from(val.entries()) : typeof val === "object" ? Object.entries(val) : [];
        for (const [ek, opt] of pairs) {
          const nk = normalizeEffortKey(ek);
          if (!nk || !opt) continue;
          const baseName = parseModelLabel(opt.label || "")?.base || String(rawKey || "");
          addEntryToEffortGroup(indexMap, baseName, nk, opt);
          const rawSlug = normalizeBaseSlug(rawKey);
          if (rawSlug && !indexMap.has(rawSlug)) indexMap.set(rawSlug, indexMap.get(normalizeBaseSlug(baseName)));
        }
      });
    }
    if (Array.isArray(modelOptions)) {
      for (const opt of modelOptions) {
        if (!opt || typeof opt.label !== "string" || isOrchestratorOption(opt)) continue;
        const p = parseModelLabel(opt.label);
        if (p?.isKnownEffort && p.base) addEntryToEffortGroup(indexMap, p.base, p.effortKey, opt);
      }
    }
    return indexMap;
  }

  function readFiberContext(el) {
    const startFiber = getReactFiber(el);
    if (!startFiber) return null;
    let selectorCtx = null, innerPopoverProps = null, outerPopoverProps = null, globalModelCtx = null;
    let conversationId, hasConversationSelector = false;

    for (let cur = startFiber, step = 0; cur && step < 160; step++, cur = cur.return) {
      const props = cur.memoizedProps;
      if (!props || typeof props !== "object") continue;
      if (!selectorCtx && props.value && typeof props.value === "object" && (props.value.effortIndex instanceof Map || Array.isArray(props.value.modelOptions))) {
        selectorCtx = props.value;
      }
      if (typeof props.setIsOpen === "function" && typeof props.setSelectedModel === "function" && Array.isArray(props.modelOptions)) {
        if (!innerPopoverProps) innerPopoverProps = props;
        outerPopoverProps = props;
      }
      if (!hasConversationSelector && "conversationId" in props && ("placement" in props || "orchestratorPickable" in props || "bestOfNConfig" in props)) {
        hasConversationSelector = true;
        conversationId = props.conversationId;
      }
      if (!globalModelCtx && typeof props.value?.setModelConfigByLabelForConversation === "function") globalModelCtx = props.value;
      if (selectorCtx && outerPopoverProps && hasConversationSelector && step > 35) break;
    }
    if (!selectorCtx && !innerPopoverProps && !outerPopoverProps && !globalModelCtx) return null;

    const modelOptions = (Array.isArray(outerPopoverProps?.modelOptions) && outerPopoverProps.modelOptions) ||
      (Array.isArray(innerPopoverProps?.modelOptions) && innerPopoverProps.modelOptions) ||
      (Array.isArray(selectorCtx?.modelOptions) && selectorCtx.modelOptions) ||
      (Array.isArray(globalModelCtx?.visibleModelConfigs) && globalModelCtx.visibleModelConfigs) || [];
    const selectedModel = outerPopoverProps?.selectedModel || innerPopoverProps?.selectedModel || selectorCtx?.selectedModel ||
      (globalModelCtx && (hasConversationSelector && typeof globalModelCtx.getModelConfigForConversation === "function" ? globalModelCtx.getModelConfigForConversation(conversationId) : globalModelCtx.currentModelConfig)) || null;
    return {
      modelOptions, selectedModel,
      effortIndex: buildNormalizedEffortIndex(selectorCtx?.effortIndex || null, modelOptions),
      unwrappedSetSelectedModel: (typeof outerPopoverProps?.setSelectedModel === "function" && outerPopoverProps.setSelectedModel) ||
        (typeof innerPopoverProps?.setSelectedModel === "function" && innerPopoverProps.setSelectedModel) ||
        (typeof selectorCtx?.setSelectedModel === "function" && selectorCtx.setSelectedModel) || null,
      setIsOpen: (typeof outerPopoverProps?.setIsOpen === "function" && outerPopoverProps.setIsOpen) ||
        (typeof innerPopoverProps?.setIsOpen === "function" && innerPopoverProps.setIsOpen) ||
        (typeof selectorCtx?.setIsOpen === "function" && selectorCtx.setIsOpen) || null,
      conversationId, hasConversationSelector,
      setModelConfigByLabelForConversation: typeof globalModelCtx?.setModelConfigByLabelForConversation === "function" ? globalModelCtx.setModelConfigByLabelForConversation : null,
      orchestratorPick: outerPopoverProps?.orchestratorPick || innerPopoverProps?.orchestratorPick || selectorCtx?.orchestratorPick || null,
      orchestratorModelOption: modelOptions.find((o) => isOrchestratorOption(o)) || null,
      orchestratorDefaultPlanner: selectorCtx?.orchestratorDefaultPlanner || null,
    };
  }

  const hasWorkingSetter = (ctx) => Boolean(ctx && (typeof ctx.unwrappedSetSelectedModel === "function" || typeof ctx.setModelConfigByLabelForConversation === "function"));

  // Surgical instance-only focus guard (NEVER mutate HTMLElement.prototype to avoid V8 IC deopt!)
  function commitModelOption(ctx, targetOption) {
    if (!ctx || !targetOption?.label) return false;
    try {
      if (typeof ctx.unwrappedSetSelectedModel === "function") {
        const editable = cachedEditableEl?.isConnected ? cachedEditableEl : document.querySelector?.('[data-lexical-editor="true"], [contenteditable="true"]') || null;
        cachedEditableEl = editable?.isConnected ? editable : null;
        const editorInst = editable?.__lexicalEditor || null;
        const hadInstFocus = Boolean(editorInst && Object.prototype.hasOwnProperty.call(editorInst, "focus"));
        const origInstFocus = hadInstFocus ? editorInst.focus : null;
        const hadElFocus = Boolean(editable && Object.prototype.hasOwnProperty.call(editable, "focus"));
        const origElFocus = hadElFocus ? editable.focus : null;
        const noop = () => {};
        if (editorInst && typeof editorInst.focus === "function") editorInst.focus = noop;
        if (editable && typeof editable.focus === "function") editable.focus = noop;
        try {
          ctx.unwrappedSetSelectedModel(targetOption);
        } finally {
          if (editorInst) { if (hadInstFocus) editorInst.focus = origInstFocus; else delete editorInst.focus; }
          if (editable) { if (hadElFocus) editable.focus = origElFocus; else delete editable.focus; }
        }
        try { ctx.setIsOpen?.(true); } catch {}
        return true;
      }
      if (typeof ctx.setModelConfigByLabelForConversation === "function") {
        ctx.setModelConfigByLabelForConversation(targetOption.label, ctx.conversationId, true);
        return true;
      }
    } catch {}
    return false;
  }

  function resolveProfileFromContext(ctx, overrideTarget, panel) {
    if (!ctx) return null;
    const mem = readMemory();
    const hasOverride = Boolean(overrideTarget && (overrideTarget.isOrchestrator === true || overrideTarget.isOrchestrator === false || overrideTarget.baseName || overrideTarget.modelOption));
    const selected = overrideTarget?.modelOption || (hasOverride ? null : ctx.selectedModel);
    const wantsOrch = overrideTarget?.isOrchestrator === true || (overrideTarget?.isOrchestrator !== false && ((selected && isOrchestratorOption(selected)) || (overrideTarget?.baseName && /^orchestrator\b/i.test(overrideTarget.baseName))));
    if (wantsOrch) {
      let plannerLabel = "";
      try { plannerLabel = String(panel?.querySelector?.('[data-testid="model-selector-orchestrator-model"]')?.textContent || "").replace(/\s+/g, " ").trim(); } catch {}
      if (!plannerLabel && ctx.orchestratorDefaultPlanner?.label) plannerLabel = ctx.orchestratorDefaultPlanner.label;
      const plannerBase = plannerLabel ? extractBaseModelName(plannerLabel) : "";
      const activeOrch = (overrideTarget?.modelOption && isOrchestratorOption(overrideTarget.modelOption) && overrideTarget.modelOption) ||
        (ctx.selectedModel && isOrchestratorOption(ctx.selectedModel) && ctx.selectedModel) || ctx.orchestratorModelOption || selected;
      return { mode: "crystal", isOrchestrator: true, locked: true, baseName: "Orchestrator", subtitle: plannerBase ? "· " + plannerBase : "", levels: [{ key: "auto", label: "Auto", option: activeOrch }], currentIndex: 0, currentKey: "auto", currentLabel: "Auto", modelOption: activeOrch };
    }

    let baseName = overrideTarget?.baseName || "", activeEffortKey = "";
    const refSel = overrideTarget?.modelOption || ctx.selectedModel;
    if (refSel && typeof refSel.label === "string" && !isOrchestratorOption(refSel)) {
      const p = parseModelLabel(refSel.label);
      if (p) {
        if (!baseName) baseName = p.base;
        if (p.isKnownEffort && normalizeBaseSlug(p.base) === normalizeBaseSlug(baseName)) activeEffortKey = p.effortKey;
      } else if (!baseName) baseName = refSel.label;
    }

    const group = ctx.effortIndex?.get(normalizeBaseSlug(baseName)) || null;
    if (group?.byEffort?.size >= 2) {
      const sortedKeys = EFFORT_ORDER.filter((k) => group.byEffort.has(k));
      if (!activeEffortKey || !group.byEffort.has(activeEffortKey)) {
        const rk = normalizeEffortKey(mem[group.baseName] || mem[baseName]);
        activeEffortKey = (rk && group.byEffort.has(rk)) ? rk : group.byEffort.has("medium") ? "medium" : (sortedKeys[0] || "");
      }
      const levels = sortedKeys.map((k) => ({ key: k, label: EFFORT_LABELS[k] || k, option: group.byEffort.get(k) }));
      const idx = Math.max(0, sortedKeys.indexOf(activeEffortKey));
      return { mode: "starlight", isOrchestrator: false, locked: false, baseName: group.baseName, subtitle: "", levels, currentIndex: idx, currentKey: levels[idx]?.key || activeEffortKey, currentLabel: levels[idx]?.label || formatEffortLabel(activeEffortKey), modelOption: levels[idx]?.option || selected };
    }

    const ps = parseModelLabel(selected?.label || baseName);
    const fixedLabel = ps?.effortLabel || "Auto";
    return { mode: "crystal", isOrchestrator: false, locked: true, baseName: ps?.base || baseName || "Model", subtitle: "", levels: [{ key: normalizeEffortKey(fixedLabel) || "fixed", label: fixedLabel, option: selected }], currentIndex: 0, currentKey: normalizeEffortKey(fixedLabel) || "fixed", currentLabel: fixedLabel, modelOption: selected };
  }

  function resolveFallbackPanelProfile(panel) {
    const trigLabel = getCurrentModelLabel();
    if (AUTO_ORCH_RE.test(trigLabel)) {
      const plannerBase = extractBaseModelName(panel.querySelector?.('[data-testid="model-selector-orchestrator-model"]')?.textContent || "");
      return { mode: "crystal", isOrchestrator: true, locked: true, baseName: "Orchestrator", subtitle: plannerBase ? "· " + plannerBase : "", levels: [{ key: "auto", label: "Auto", option: null }], currentIndex: 0, currentKey: "auto", currentLabel: "Auto", modelOption: null };
    }
    const parsed = parseModelLabel(trigLabel);
    const groupSpans = Array.from(panel.querySelectorAll?.('[data-testid="model-selector-effort-group"]') || []);
    const matched = groupSpans.find((sp) => normalizeBaseSlug(sp.getAttribute?.("data-model-base") || sp.textContent) === normalizeBaseSlug(parsed?.base)) || groupSpans[0];
    if (matched) {
      const base = matched.getAttribute?.("data-model-base") || String(matched.textContent || "").trim();
      const keys = /neon|hydrogen/i.test(base) ? ["low", "medium", "high", "xhigh"] : ["low", "medium", "high"];
      const curKey = parsed?.isKnownEffort && keys.includes(parsed.effortKey) ? parsed.effortKey : "medium";
      return { mode: "starlight", isOrchestrator: false, locked: false, baseName: base, subtitle: "", levels: keys.map((k) => ({ key: k, label: EFFORT_LABELS[k], option: null })), currentIndex: Math.max(0, keys.indexOf(curKey)), currentKey: curKey, currentLabel: EFFORT_LABELS[curKey], modelOption: null };
    }
    return { mode: "crystal", isOrchestrator: false, locked: true, baseName: parsed?.base || "Model", subtitle: "", levels: [{ key: "auto", label: parsed?.effortLabel || "Auto", option: null }], currentIndex: 0, currentKey: "auto", currentLabel: parsed?.effortLabel || "Auto", modelOption: null };
  }

  function tierColorFor(key, dark) {
    const k = normalizeEffortKey(key);
    const m = dark ? { off: "#94a3b8", minimal: "#94a3b8", low: "#93c5fd", medium: "#c4b5fd", high: "#d8b4fe", xhigh: "#e879f9", max: "#e879f9" }
      : { off: "#64748b", minimal: "#64748b", low: "#2563eb", medium: "#6d28d9", high: "#7c3aed", xhigh: "#a21caf", max: "#a21caf" };
    return m[k] || (dark ? "#f5f0ff" : "#312e81");
  }

  function tierFillGradientFor(key, pct, starNeko) {
    const k = normalizeEffortKey(key);
    if (!starNeko) {
      if (k === "xhigh" || k === "max") return "linear-gradient(90deg,#065f46 0%,#059669 40%,#10b981 74%,#34d399 100%)";
      if (k === "high") return "linear-gradient(90deg,#0f766e 0%,#0d9488 50%,#14b8a6 100%)";
      return "linear-gradient(90deg,#1d4ed8 0%,#2563eb 55%,#38bdf8 100%)";
    }
    if (k === "low" || k === "minimal" || k === "off") return "linear-gradient(90deg,#1e1b4b 0%,#3730a3 52%,#6366f1 100%)";
    if (k === "medium") return "linear-gradient(90deg,#24185c 0%,#4c1d95 45%,#7c3aed 80%,#a855f7 100%)";
    if (k === "high") return "linear-gradient(90deg,#2b1464 0%,#5b21b6 34%,#8b5cf6 68%,#c084fc 100%)";
    if (pct >= 0.85 || k === "xhigh" || k === "max") return "linear-gradient(90deg,#27125c 0%,#581c87 22%,#7e22ce 48%,#a855f7 76%,#d946ef 94%,#f0abfc 100%)";
    return "linear-gradient(90deg,#2b1464 0%,#6d28d9 52%,#a855f7 100%)";
  }

  function detentTargetIndex(currentIdx, ptrPct, count) {
    if (count <= 1) return 0;
    const clamped = Math.max(0, Math.min(1, ptrPct)), maxIdx = count - 1, step = 1 / maxIdx;
    const cur = Math.max(0, Math.min(maxIdx, currentIdx)), delta = clamped - cur * step;
    if (Math.abs(delta) < step * 0.64) return cur;
    return delta > 0 ? Math.min(maxIdx, Math.floor((clamped + step * 0.36) / step)) : Math.max(0, Math.ceil((clamped - step * 0.36) / step));
  }

  function syncRowEffortDisplay(panel, profile) {
    if (!panel || !profile || profile.isOrchestrator || !profile.baseName) return;
    const color = tierColorFor(profile.currentKey, detectHostDark()), targetSlug = normalizeBaseSlug(profile.baseName);
    try {
      for (const sp of panel.querySelectorAll?.('[data-testid="model-selector-effort-group"]') || []) {
        if (normalizeBaseSlug(sp.getAttribute?.("data-model-base") || sp.textContent) === targetSlug) {
          const sib = sp.nextSibling;
          if (sib && sib.tagName === "SPAN") {
            const short = profile.currentKey === "xhigh" ? "XHigh" : profile.currentLabel;
            if (sib.textContent !== short) sib.textContent = short;
            if (sib.style) { sib.style.color = color; sib.style.opacity = "0.95"; sib.style.fontWeight = "600"; }
          }
        }
      }
    } catch {}
  }

  function ensureStyle() {
    const head = document.head || document.documentElement;
    if (!head) return;
    const cssKey = `${detectSurfaceMode()}:${cfg.themeStyle}`;
    let style = document.getElementById?.(STYLE_ID) || head.querySelector?.("#" + STYLE_ID);
    if (style && lastCssKey === cssKey) return;
    if (!style) { style = document.createElement("style"); style.id = STYLE_ID; head.appendChild(style); }
    lastCssKey = cssKey;

    const dark = detectHostDark(), glass = detectIsGlass(), sn = cfg.themeStyle !== "official";
    const cardBg = glass ? (dark ? (sn ? "rgba(20,15,36,.72)" : "rgba(18,20,28,.74)") : (sn ? "rgba(248,244,255,.82)" : "rgba(255,255,255,.84)")) : (dark ? (sn ? "rgba(22,19,34,.96)" : "rgba(20,22,30,.96)") : "rgba(255,255,255,.98)");
    const cardBorder = dark ? (sn ? "rgba(176,146,255,.28)" : "rgba(255,255,255,.16)") : (sn ? "rgba(139,92,246,.24)" : "rgba(15,23,42,.14)");
    const cardMaxBorder = dark ? (sn ? "rgba(208,162,255,.56)" : "rgba(52,211,153,.52)") : (sn ? "rgba(147,51,234,.44)" : "rgba(5,150,105,.42)");
    const cardMaxShadow = dark ? (sn ? "0 0 14px rgba(168,85,247,.24),inset 0 1px 0 rgba(255,255,255,.14)" : "0 0 12px rgba(16,185,129,.20),inset 0 1px 0 rgba(255,255,255,.12)") : (sn ? "0 3px 12px rgba(139,92,246,.14),inset 0 1px 0 rgba(255,255,255,.94)" : "0 3px 10px rgba(15,23,42,.08)");
    const fg = dark ? "#f5f0ff" : "#1a162b", muted = dark ? "rgba(226,214,255,.76)" : "rgba(52,42,82,.78)";

    style.textContent = `
body:has([data-testid="model-selector-panel"].maomao-effort-panel-enhanced) [role="menu"]:has([data-testid="model-selector-effort-option"]):not(:has([data-testid="model-selector-panel"])),
body:has([data-testid="model-selector-panel"].maomao-effort-panel-enhanced) div[role="presentation"]:has(> [role="menu"] [data-testid="model-selector-effort-option"]):not(:has([data-testid="model-selector-panel"])){display:none !important;visibility:hidden !important;pointer-events:none !important;}
[data-testid="model-selector-panel"].maomao-effort-panel-enhanced [role="menuitem"]:has([data-testid="model-selector-effort-group"]) > span:last-child svg{opacity:0 !important;pointer-events:none !important;}
[data-maomao-effort-hidden="1"]{display:none !important;}
.maomao-effort-section,.maomao-effort-section *,.maomao-effort-section:focus,.maomao-effort-section:focus-visible,.maomao-effort-section:focus-within,.maomao-effort-section *:focus,.maomao-effort-section *:focus-visible{outline:none !important;outline-width:0 !important;user-select:none !important;-webkit-user-select:none !important;}
.maomao-effort-section{box-sizing:border-box;padding:2px 4px 4px;flex-shrink:0;contain:layout style;}
.maomao-effort-sep{height:1px;margin:2px -4px 6px;background:${dark ? "rgba(255,255,255,.09)" : "rgba(15,23,42,.10)"};}
.maomao-effort-card{box-sizing:border-box;padding:9px 11px 10px;border-radius:13px;background:${cardBg};border:1px solid ${cardBorder};box-shadow:${dark ? "inset 0 1px 0 rgba(255,255,255,.10)" : "inset 0 1px 0 rgba(255,255,255,.92),0 2px 6px rgba(15,23,42,.06)"};color:${fg};font-family:inherit;position:relative;overflow:hidden;contain:layout style;transition:border-color 160ms ease,box-shadow 180ms ease;}
.maomao-effort-card[data-tier-max="1"]{border-color:${cardMaxBorder};box-shadow:${cardMaxShadow};}
.maomao-effort-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;font-size:12px;line-height:1.2;}
.maomao-effort-title-wrap{display:inline-flex;align-items:center;gap:5px;min-width:0;}
.maomao-effort-title{color:${muted};font-weight:550;letter-spacing:.01em;white-space:nowrap;}
.maomao-effort-sub{color:${dark ? "rgba(216,200,255,.56)" : "rgba(76,62,118,.66)"};font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.maomao-effort-value{font-weight:680;font-size:12px;letter-spacing:.01em;white-space:nowrap;flex-shrink:0;transition:color 140ms ease;}
.maomao-effort-track-wrap{position:relative;height:26px;display:flex;align-items:center;cursor:pointer;touch-action:none;}
.maomao-effort-track{position:relative;width:100%;height:26px;border-radius:9999px;background:${dark ? "rgba(12,10,24,.84)" : "rgba(109,86,178,.14)"};border:1px solid ${dark ? "rgba(196,174,255,.22)" : "rgba(124,58,237,.22)"};box-shadow:inset 0 2px 5px rgba(0,0,0,${dark ? ".42" : ".14"});overflow:hidden;}
.maomao-effort-fill{position:absolute;left:0;top:0;bottom:0;min-width:26px;border-radius:9999px;background:var(--maomao-effort-grad,linear-gradient(90deg,#27125c 0%,#6d28d9 52%,#c084fc 90%,#f0abfc 100%));box-shadow:0 0 14px var(--maomao-effort-glow,rgba(168,85,247,.48)),inset 0 1px 0 rgba(255,255,255,.24);transition:width 140ms cubic-bezier(.22,1,.36,1);overflow:hidden;}
.maomao-effort-card[data-dragging="1"] .maomao-effort-fill,.maomao-effort-card[data-dragging="1"] .maomao-effort-thumb{transition:none;}
.maomao-effort-nebula-sheen{position:absolute;inset:0;pointer-events:none;background:radial-gradient(64% 120% at 78% 50%,rgba(244,182,255,.34) 0%,rgba(168,85,247,.12) 48%,transparent 80%);}
.maomao-effort-stars-svg,.maomao-crystal-facets{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;}
.maomao-effort-stops{position:absolute;inset:0 13px;pointer-events:none;}
.maomao-effort-stop{position:absolute;top:50%;width:3.5px;height:3.5px;border-radius:9999px;transform:translate(-50%,-50%);background:${dark ? "rgba(255,255,255,.24)" : "rgba(76,29,149,.24)"};}
.maomao-effort-stop[data-passed="1"]{background:rgba(255,255,255,.56);}
.maomao-effort-thumb{position:absolute;top:50%;width:20px;height:20px;border-radius:9999px;transform:translate(-50%,-50%);background:radial-gradient(circle at 38% 34%,#fff 0%,#fff 58%,#f3e8ff 84%,#d8b4fe 100%);box-shadow:0 0 10px rgba(255,255,255,.94),0 0 18px var(--maomao-effort-glow,rgba(216,180,254,.72)),0 1px 3px rgba(15,10,35,.38);transition:left 140ms cubic-bezier(.22,1,.36,1),transform 110ms ease;pointer-events:none;z-index:2;}
.maomao-effort-track-wrap:hover .maomao-effort-thumb,.maomao-effort-card[data-dragging="1"] .maomao-effort-thumb{transform:translate(-50%,-50%) scale(1.06);}
.maomao-crystal-bar{position:relative;width:100%;height:26px;border-radius:9999px;overflow:hidden;border:1px solid ${dark ? "rgba(236,244,255,.42)" : "rgba(100,116,139,.36)"};background:${dark ? "linear-gradient(108deg,#1e2432 0%,#64748b 18%,#e2e8f0 36%,#fff 54%,#cbd5e1 72%,#334155 88%,#1e293b 100%)" : "linear-gradient(108deg,#94a3b8 0%,#cbd5e1 18%,#f8fafc 42%,#fff 58%,#e2e8f0 78%,#64748b 100%)"};box-shadow:inset 0 1.5px 0 rgba(255,255,255,.88),inset 0 -2px 4px rgba(15,23,42,${dark ? ".60" : ".26"}),0 2px 10px rgba(148,163,184,${dark ? ".22" : ".16"});--mx:62%;--my:45%;cursor:default;}
.maomao-crystal-sheen{position:absolute;inset:0;pointer-events:none;background:radial-gradient(92px 34px at var(--mx,62%) var(--my,45%),rgba(255,255,255,.84) 0%,rgba(226,238,255,.32) 44%,transparent 74%);mix-blend-mode:${dark ? "screen" : "overlay"};opacity:.82;}
.maomao-crystal-lock{position:absolute;right:8px;top:50%;transform:translateY(-50%);width:14px;height:14px;display:inline-flex;align-items:center;justify-content:center;color:${dark ? "rgba(30,41,59,.78)" : "rgba(15,23,42,.72)"};pointer-events:none;z-index:2;}`;
  }

  const STARFIELD_SVG =
    `<svg class="maomao-effort-stars-svg" data-testid="maomao-starfield" viewBox="0 0 260 26" preserveAspectRatio="xMinYMid slice" aria-hidden="true">` +
    `<path class="maomao-star" d="M16 12L17.1 14.9L20 16L17.1 17.1L16 20L14.9 17.1L12 16L14.9 14.9Z" fill="#fff" opacity=".92"/>` +
    `<circle class="maomao-star" cx="29" cy="8" r="1.2" fill="#f5d0fe" opacity=".82"/><circle class="maomao-star" cx="46" cy="19" r="1.4" fill="#fff" opacity=".78"/>` +
    `<path class="maomao-star" d="M64 5.5L65.3 8.7L68.5 10L65.3 11.3L64 14.5L62.7 11.3L59.5 10L62.7 8.7Z" fill="#fff" opacity=".96"/>` +
    `<circle class="maomao-star" cx="82" cy="17.5" r="1.2" fill="#e9d5ff" opacity=".76"/>` +
    `<path class="maomao-star" d="M101 8.5L102 11L104.5 12L102 13L101 15.5L100 13L97.5 12L100 11Z" fill="#fff" opacity=".88"/>` +
    `<circle class="maomao-star" cx="122" cy="7" r="1.3" fill="#fff" opacity=".86"/>` +
    `<path class="maomao-star" d="M140 13L141.2 16L144.2 17.2L141.2 18.4L140 21.4L138.8 18.4L135.8 17.2L138.8 16Z" fill="#fff" opacity=".95"/>` +
    `<circle class="maomao-star" cx="158" cy="9.5" r="1.1" fill="#f5d0fe" opacity=".74"/>` +
    `<path class="maomao-star" d="M177 10.5L178.1 13.3L180.9 14.4L178.1 15.5L177 18.3L175.9 15.5L173.1 14.4L175.9 13.3Z" fill="#fff" opacity=".90"/>` +
    `<circle class="maomao-star" cx="195" cy="7.5" r="1.5" fill="#fff" opacity=".88"/>` +
    `<path class="maomao-star" d="M212 14L213 16.5L215.5 17.5L213 18.5L212 21L211 18.5L208.5 17.5L211 16.5Z" fill="#fff" opacity=".92"/>` +
    `<circle class="maomao-star" cx="228" cy="10.5" r="1.3" fill="#f5d0fe" opacity=".84"/><circle class="maomao-star" cx="241" cy="16.5" r="1.4" fill="#fff" opacity=".90"/></svg>`;

  function buildCrystalBarDom() {
    const bar = document.createElement("div");
    bar.className = "maomao-crystal-bar";
    bar.setAttribute("data-testid", "maomao-crystal-bar");
    bar.innerHTML =
      `<svg class="maomao-crystal-facets" viewBox="0 0 260 26" preserveAspectRatio="none" aria-hidden="true"><defs>` +
      `<linearGradient id="mm-cryst-hi" x1="0" y1="0" x2="1" y2="0.4"><stop offset="0%" stop-color="#f8fafc" stop-opacity=".88"/><stop offset="50%" stop-color="#fff" stop-opacity=".98"/><stop offset="100%" stop-color="#cbd5e1" stop-opacity=".55"/></linearGradient>` +
      `<linearGradient id="mm-cryst-dark" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stop-color="#0f172a" stop-opacity=".72"/><stop offset="60%" stop-color="#334155" stop-opacity=".46"/><stop offset="100%" stop-color="#94a3b8" stop-opacity=".16"/></linearGradient></defs>` +
      `<polygon points="0,26 24,14 68,26" fill="url(#mm-cryst-dark)"/><polygon points="0,0 44,0 24,14 0,18" fill="url(#mm-cryst-hi)" opacity=".82"/>` +
      `<polygon points="44,0 108,0 74,16 24,14" fill="#e2e8f0" opacity=".78"/><polygon points="24,14 74,16 122,26 68,26" fill="url(#mm-cryst-dark)" opacity=".86"/>` +
      `<polygon points="108,0 186,0 148,14 74,16" fill="url(#mm-cryst-hi)"/><polygon points="74,16 148,14 198,26 122,26" fill="#475569" opacity=".58"/>` +
      `<polygon points="186,0 260,0 236,15 148,14" fill="#fff" opacity=".92"/><polygon points="148,14 236,15 260,26 198,26" fill="#1e293b" opacity=".64"/>` +
      `<polyline points="0,18 24,14 74,16 148,14 236,15 260,10" fill="none" stroke="rgba(255,255,255,.88)" stroke-width=".9"/>` +
      `<polyline points="44,0 24,14 68,26" fill="none" stroke="rgba(255,255,255,.65)" stroke-width=".7"/>` +
      `<polyline points="108,0 74,16 122,26" fill="none" stroke="rgba(255,255,255,.62)" stroke-width=".7"/>` +
      `<polyline points="186,0 148,14 198,26" fill="none" stroke="rgba(255,255,255,.72)" stroke-width=".7"/></svg>` +
      `<div class="maomao-crystal-sheen"></div><span class="maomao-crystal-lock" aria-hidden="true"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></span>`;
    bar.addEventListener("pointermove", (e) => {
      const r = bar.getBoundingClientRect?.();
      if (!r || r.width <= 0 || r.height <= 0) return;
      bar.style.setProperty("--mx", Math.max(0, Math.min(100, (((e.clientX || 0) - r.left) / r.width) * 100)).toFixed(1) + "%");
      bar.style.setProperty("--my", Math.max(0, Math.min(100, (((e.clientY || 0) - r.top) / r.height) * 100)).toFixed(1) + "%");
    });
    return bar;
  }

  function buildStarlightTrackDom(card, getProfile, onSelectIndex) {
    const trackWrap = document.createElement("div");
    trackWrap.className = "maomao-effort-track-wrap";
    trackWrap.setAttribute("role", "slider"); trackWrap.setAttribute("tabindex", "-1"); trackWrap.setAttribute("aria-label", "推理等级");
    const track = document.createElement("div"); track.className = "maomao-effort-track";
    const fill = document.createElement("div"); fill.className = "maomao-effort-fill";
    fill.innerHTML = `<div class="maomao-effort-nebula-sheen"></div>${STARFIELD_SVG}`;
    const stops = document.createElement("div"); stops.className = "maomao-effort-stops";
    const thumb = document.createElement("div"); thumb.className = "maomao-effort-thumb";
    track.appendChild(fill); track.appendChild(stops); trackWrap.appendChild(track); trackWrap.appendChild(thumb);

    let dragging = false, activeIdx = 0, lastStopCount = -1, stopEls = [], winBound = false;

    function renderVisual(idx, previewPct) {
      const prof = getProfile();
      if (!prof || prof.levels.length < 1) return;
      const count = prof.levels.length, safeIdx = Math.max(0, Math.min(count - 1, idx));
      activeIdx = safeIdx;
      const pct = previewPct != null ? Math.max(0, Math.min(1, previewPct)) : (count > 1 ? safeIdx / (count - 1) : 1);
      const tier = prof.levels[safeIdx], isMax = count > 1 && safeIdx === count - 1 && tier?.key !== "off", sn = cfg.themeStyle !== "official";
      card.setAttribute("data-tier-max", isMax ? "1" : "0");
      card.setAttribute("data-effort-key", tier?.key || "");
      trackWrap.setAttribute("aria-valuemin", "0"); trackWrap.setAttribute("aria-valuemax", String(Math.max(0, count - 1)));
      trackWrap.setAttribute("aria-valuenow", String(safeIdx)); trackWrap.setAttribute("aria-valuetext", tier?.label || "");
      const glow = !sn ? "rgba(16,185,129,.56)" : isMax ? "rgba(217,70,239,.72)" : tier?.key === "high" ? "rgba(192,132,252,.64)" : "rgba(139,92,246,.48)";
      fill.style.setProperty("--maomao-effort-grad", tierFillGradientFor(tier?.key, pct, sn));
      fill.style.setProperty("--maomao-effort-glow", glow);
      thumb.style.setProperty("--maomao-effort-glow", glow);
      fill.style.width = `calc(26px + (100% - 26px) * ${pct.toFixed(4)})`;
      thumb.style.left = `calc(13px + (100% - 26px) * ${pct.toFixed(4)})`;
      if (lastStopCount !== count) {
        lastStopCount = count; stops.innerHTML = ""; stopEls = [];
        for (let i = 0; i < count; i++) {
          const dot = document.createElement("span"); dot.className = "maomao-effort-stop";
          dot.style.left = (count > 1 ? (i / (count - 1)) * 100 : 50).toFixed(2) + "%";
          stops.appendChild(dot); stopEls.push(dot);
        }
      }
      for (let i = 0; i < stopEls.length; i++) stopEls[i].setAttribute("data-passed", i <= safeIdx ? "1" : "0");
    }

    const clientXToPct = (cx) => {
      const r = trackWrap.getBoundingClientRect?.();
      return !r || r.width <= 0 ? 0 : Math.max(0, Math.min(1, ((cx || 0) - (r.left + 13)) / Math.max(1, r.width - 26)));
    };
    const updateAt = (clientX, snap) => {
      const prof = getProfile();
      if (!prof || prof.locked || prof.levels.length <= 1) return;
      const pct = clientXToPct(clientX), prev = activeIdx, next = detentTargetIndex(prev, pct, prof.levels.length);
      renderVisual(next, snap ? null : pct);
      if (next !== prev) onSelectIndex(next);
    };
    const winMove = (e) => { if (dragging) { e?.stopPropagation?.(); updateAt(e.clientX, false); } };
    const winUp = (e) => { if (dragging) finishDrag(e); };
    const unbindWin = () => { if (winBound) { winBound = false; window.removeEventListener?.("pointermove", winMove); window.removeEventListener?.("pointerup", winUp); } };

    function finishDrag(e) {
      if (!dragging) return;
      e?.stopPropagation?.(); dragging = false; card.setAttribute("data-dragging", "0"); unbindWin();
      if (typeof e?.clientX === "number") updateAt(e.clientX, true); else renderVisual(activeIdx, null);
    }

    trackWrap.addEventListener("pointerdown", (e) => {
      e?.stopPropagation?.(); e?.preventDefault?.();
      const prof = getProfile();
      if (!prof || prof.locked || prof.levels.length <= 1) return;
      dragging = true; card.setAttribute("data-dragging", "1");
      try { trackWrap.setPointerCapture?.(e.pointerId); } catch {}
      if (!winBound) { winBound = true; window.addEventListener?.("pointermove", winMove); window.addEventListener?.("pointerup", winUp); }
      updateAt(e.clientX, false);
    });
    trackWrap.addEventListener("pointermove", (e) => { if (dragging) { e?.stopPropagation?.(); updateAt(e.clientX, false); } });
    trackWrap.addEventListener("pointerup", finishDrag);
    trackWrap.addEventListener("pointercancel", finishDrag);
    trackWrap.addEventListener("keydown", (e) => {
      const prof = getProfile();
      if (!prof || prof.locked || prof.levels.length <= 1) return;
      const map = { ArrowRight: activeIdx + 1, ArrowUp: activeIdx + 1, ArrowLeft: activeIdx - 1, ArrowDown: activeIdx - 1, Home: 0, End: prof.levels.length - 1 };
      if (!(e?.key in map)) return;
      e.preventDefault?.(); e.stopPropagation?.();
      const next = Math.max(0, Math.min(prof.levels.length - 1, map[e.key]));
      if (next !== activeIdx) { renderVisual(next, null); onSelectIndex(next); }
    });

    return { el: trackWrap, renderVisual, isDragging: () => dragging, cleanup: unbindWin };
  }

  function isComposerModelPanel(panel, ctx) {
    if (!panel) return false;
    if (ctx) {
      if (ctx.hasConversationSelector) return true;
      return Boolean(document.querySelector?.('.agy-composer-footer [data-testid="model-selector-trigger"][data-popup-open], .agy-composer-footer [data-testid="model-selector-trigger"][aria-expanded="true"]'));
    }
    return Boolean(document.querySelector?.('[data-testid="model-selector-trigger"]'));
  }

  function mountOnAntigravityPanel(panel) {
    if (!panel || mountedPopups.has(panel)) return;
    const initialCtx = readFiberContext(panel);
    if (!isComposerModelPanel(panel, initialCtx)) return;
    ensureStyle();

    const section = document.createElement("div");
    section.className = "maomao-effort-section";
    section.setAttribute("data-maomao-effort-section", "1"); section.setAttribute("tabindex", "-1");
    const stopProp = (ev) => ev?.stopPropagation?.();
    for (const ev of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) section.addEventListener(ev, stopProp);

    const sep = document.createElement("div"); sep.className = "maomao-effort-sep"; sep.setAttribute("role", "separator");
    const card = document.createElement("div"); card.className = "maomao-effort-card"; card.setAttribute("data-surface", detectSurfaceMode());
    const head = document.createElement("div"); head.className = "maomao-effort-head";
    const titleWrap = document.createElement("span"); titleWrap.className = "maomao-effort-title-wrap";
    const titleEl = document.createElement("span"); titleEl.className = "maomao-effort-title"; titleEl.textContent = "推理等级";
    const subEl = document.createElement("span"); subEl.className = "maomao-effort-sub";
    titleWrap.appendChild(titleEl); titleWrap.appendChild(subEl);
    const valueEl = document.createElement("span"); valueEl.className = "maomao-effort-value"; valueEl.setAttribute("data-testid", "maomao-effort-value");
    head.appendChild(titleWrap); head.appendChild(valueEl);
    const slot = document.createElement("div"); slot.className = "maomao-effort-slot";
    card.appendChild(head); card.appendChild(slot); section.appendChild(sep); section.appendChild(card);

    let cachedCtx = initialCtx, overrideTarget = null, currentProfile = null, starlightCtrl = null, renderedMode = "";

    function applyProfileUi(profile) {
      if (!profile) return;
      currentProfile = profile;
      const dark = detectHostDark();
      card.setAttribute("data-surface", detectSurfaceMode());
      card.setAttribute("data-maomao-effort", profile.mode);
      card.setAttribute("data-locked", profile.locked ? "1" : "0");
      subEl.textContent = profile.subtitle || ""; subEl.style.display = profile.subtitle ? "" : "none";
      valueEl.textContent = profile.currentLabel;
      valueEl.style.color = profile.mode === "crystal" ? (dark ? "#f8fafc" : "#1e1b4b") : tierColorFor(profile.currentKey, dark);
      if (profile.mode === "crystal") {
        card.setAttribute("data-tier-max", "0");
        if (renderedMode !== "crystal") {
          starlightCtrl?.cleanup(); starlightCtrl = null; slot.innerHTML = "";
          slot.appendChild(buildCrystalBarDom()); renderedMode = "crystal";
        }
      } else {
        if (renderedMode !== "starlight") {
          slot.innerHTML = ""; starlightCtrl = buildStarlightTrackDom(card, () => currentProfile, commitIndex);
          slot.appendChild(starlightCtrl.el); renderedMode = "starlight";
        }
        if (!starlightCtrl.isDragging()) starlightCtrl.renderVisual(profile.currentIndex, null);
      }
    }

    function refreshVisualOnly() {
      if (!currentProfile) return;
      const dark = detectHostDark();
      card.setAttribute("data-surface", detectSurfaceMode());
      valueEl.style.color = currentProfile.mode === "crystal" ? (dark ? "#f8fafc" : "#1e1b4b") : tierColorFor(currentProfile.currentKey, dark);
      if (renderedMode === "starlight" && starlightCtrl && !starlightCtrl.isDragging()) starlightCtrl.renderVisual(currentProfile.currentIndex, null);
    }

    function syncFromFiber(fresh) {
      if (fresh) cachedCtx = readFiberContext(panel) || cachedCtx;
      applyProfileUi(cachedCtx ? resolveProfileFromContext(cachedCtx, overrideTarget, panel) : resolveFallbackPanelProfile(panel));
    }

    function commitIndex(idx) {
      const ctx = readFiberContext(panel) || cachedCtx; cachedCtx = ctx;
      const prof = currentProfile;
      if (!prof || prof.locked || !prof.levels[idx]) return;
      const chosen = prof.levels[idx];
      const nextProf = { ...prof, currentIndex: idx, currentKey: chosen.key, currentLabel: chosen.label, modelOption: chosen.option };
      overrideTarget = { isOrchestrator: false, baseName: prof.baseName, modelOption: chosen.option };
      if (prof.baseName && chosen.label) writeMemory(prof.baseName, chosen.label);
      if (ctx && chosen.option) commitModelOption(ctx, chosen.option);
      applyProfileUi(nextProf); syncRowEffortDisplay(panel, nextProf); lastTriggerLabel = getCurrentModelLabel();
    }

    function findClickableModelRow(target) {
      if (!target?.closest || target.closest("[data-maomao-effort-section], button[aria-label='Edit Model'], [data-testid='orchestrator-picker-row']")) return null;
      const orch = target.closest('[data-testid="model-selector-orchestrator"]');
      if (orch && panel.contains(orch)) return { type: "orchestrator", row: orch };
      const single = target.closest('[data-testid="model-selector-item"]');
      if (single && panel.contains(single)) return { type: "single", row: single, label: single.getAttribute?.("data-model-label") || "" };
      const mi = target.closest('[role="menuitem"]');
      if (!mi || !panel.contains(mi)) return null;
      const gs = mi.querySelector?.('[data-testid="model-selector-effort-group"]');
      const base = gs ? (gs.getAttribute?.("data-model-base") || String(gs.textContent || "").trim()) : "";
      return base ? { type: "group", row: mi, base } : null;
    }

    function resolveRowCommitTarget(ctx, hit) {
      if (!ctx || !hit || !hasWorkingSetter(ctx)) return null;
      if (hit.type === "orchestrator") {
        if (!ctx.orchestratorModelOption) return null;
        const ov = { isOrchestrator: true, baseName: "Orchestrator", modelOption: ctx.orchestratorModelOption };
        return { option: ctx.orchestratorModelOption, override: ov, profile: resolveProfileFromContext(ctx, ov, panel), isGroup: false };
      }
      if (hit.type === "group" && hit.base) {
        const prof = resolveProfileFromContext(ctx, { isOrchestrator: false, baseName: hit.base }, panel);
        return prof?.modelOption?.label ? { option: prof.modelOption, override: { isOrchestrator: false, baseName: prof.baseName, modelOption: prof.modelOption }, profile: prof, isGroup: true } : null;
      }
      if (hit.type === "single" && hit.label) {
        const opt = (ctx.modelOptions || []).find((o) => o?.label === hit.label) || null;
        if (!opt?.label) return null;
        const ov = { isOrchestrator: false, baseName: hit.label, modelOption: opt };
        return { option: opt, override: ov, profile: resolveProfileFromContext(ctx, ov, panel), isGroup: false };
      }
      return null;
    }

    const onPanelUpCapture = (ev) => {
      if (ev?.target?.closest?.("[data-maomao-effort-section]")) return;
      const hit = findClickableModelRow(ev?.target);
      if (!hit) return;
      const ctx = cachedCtx || readFiberContext(panel); if (ctx) cachedCtx = ctx;
      if (!resolveRowCommitTarget(ctx, hit)) return;
      ev.stopPropagation?.(); ev.stopImmediatePropagation?.();
    };
    const onPanelClickCapture = (ev) => {
      if (ev?.target?.closest?.("[data-maomao-effort-section]")) return;
      const hit = findClickableModelRow(ev?.target);
      if (!hit) return;
      const ctx = readFiberContext(panel) || cachedCtx; cachedCtx = ctx;
      const target = resolveRowCommitTarget(ctx, hit);
      if (!target || !commitModelOption(ctx, target.option)) return;
      ev.preventDefault?.(); ev.stopPropagation?.(); ev.stopImmediatePropagation?.();
      overrideTarget = target.override;
      applyProfileUi(target.profile);
      if (target.isGroup) syncRowEffortDisplay(panel, target.profile);
      lastTriggerLabel = getCurrentModelLabel();
    };

    panel.addEventListener("pointerup", onPanelUpCapture, true);
    panel.addEventListener("mouseup", onPanelUpCapture, true);
    panel.addEventListener("click", onPanelClickCapture, true);
    panel.classList?.add?.("maomao-effort-panel-enhanced");
    const listWrap = panel.children?.[0] || null;
    if (listWrap?.nextSibling && typeof panel.insertBefore === "function") panel.insertBefore(section, listWrap.nextSibling);
    else panel.appendChild(section);

    lastTriggerLabel = getCurrentModelLabel();
    syncFromFiber(false);

    mountedPopups.set(panel, {
      root: section, get mode() { return currentProfile?.mode || "starlight"; }, refreshVisualOnly,
      syncFromTrigger() { overrideTarget = null; syncFromFiber(true); },
      cleanup() {
        try { panel.removeEventListener("pointerup", onPanelUpCapture, true); panel.removeEventListener("mouseup", onPanelUpCapture, true); panel.removeEventListener("click", onPanelClickCapture, true); panel.classList?.remove?.("maomao-effort-panel-enhanced"); } catch {}
        starlightCtrl?.cleanup(); starlightCtrl = null;
        try { section.remove(); } catch {}
      },
    });
  }

  function classifyEffortItem(el) {
    if (!el || el.closest?.("[data-maomao-effort], [data-maomao-effort-section]")) return null;
    const tid = el.getAttribute?.("data-testid");
    if (tid === "model-selector-effort-option" || tid === "orchestrator-picker-effort") return null;
    const raw = String(el.getAttribute?.("data-effort-label") || el.textContent || "").replace(/\s+/g, " ").trim();
    if (!raw || raw.length > 32) return null;
    const cleaned = raw.replace(/[✓✔•·]+/g, "").trim();
    for (let i = 0; i < EFFORT_RANK.length; i++) {
      if (EFFORT_RANK[i].re.test(cleaned)) {
        const selected = el.getAttribute?.("aria-checked") === "true" || el.getAttribute?.("aria-selected") === "true" || el.getAttribute?.("data-state") === "checked" || el.getAttribute?.("data-selected") === "true" || Boolean(el.querySelector?.('[data-testid="check-icon"], svg.lucide-check, [aria-checked="true"]'));
        return { el, key: EFFORT_RANK[i].key, rank: i, label: cleaned, selected };
      }
    }
    return null;
  }

  function mountStandaloneMenu(popup, items) {
    if (!popup || mountedPopups.has(popup)) return;
    ensureStyle();
    const section = document.createElement("div"); section.className = "maomao-effort-section"; section.setAttribute("data-maomao-effort-section", "1");
    const card = document.createElement("div"); card.className = "maomao-effort-card"; card.setAttribute("data-surface", detectSurfaceMode());
    const head = document.createElement("div"); head.className = "maomao-effort-head";
    const titleEl = document.createElement("span"); titleEl.className = "maomao-effort-title"; titleEl.textContent = "推理等级";
    const valueEl = document.createElement("span"); valueEl.className = "maomao-effort-value"; valueEl.setAttribute("data-testid", "maomao-effort-value");
    head.appendChild(titleEl); head.appendChild(valueEl);
    const slot = document.createElement("div"); card.appendChild(head); card.appendChild(slot); section.appendChild(card);

    if (items.length >= 2) {
      items.sort((a, b) => a.rank - b.rank);
      const hidden = items.map((it) => { it.el.setAttribute("data-maomao-effort-hidden", "1"); return it.el; });
      const curIdx = Math.max(0, items.findIndex((it) => it.selected)), baseModel = extractBaseModelName(getCurrentModelLabel());
      let prof = { mode: "starlight", locked: false, baseName: baseModel, levels: items.map((it) => ({ key: it.key, label: it.label, option: it.el })), currentIndex: curIdx, currentKey: items[curIdx].key, currentLabel: items[curIdx].label };
      card.setAttribute("data-maomao-effort", "starlight");
      const ctrl = buildStarlightTrackDom(card, () => prof, (nextIdx) => {
        const it = items[nextIdx]; if (!it) return;
        prof = { ...prof, currentIndex: nextIdx, currentKey: it.key, currentLabel: it.label };
        valueEl.textContent = it.label; valueEl.style.color = tierColorFor(it.key, detectHostDark());
        if (baseModel) writeMemory(baseModel, it.label);
        try { it.el.click?.(); } catch {}
      });
      slot.appendChild(ctrl.el); valueEl.textContent = prof.currentLabel; valueEl.style.color = tierColorFor(prof.currentKey, detectHostDark());
      ctrl.renderVisual(curIdx, null); popup.insertBefore(section, items[0].el);
      mountedPopups.set(popup, {
        root: section, mode: "starlight",
        refreshVisualOnly() { card.setAttribute("data-surface", detectSurfaceMode()); valueEl.style.color = tierColorFor(prof.currentKey, detectHostDark()); },
        cleanup() { ctrl.cleanup(); for (const el of hidden) try { el.removeAttribute("data-maomao-effort-hidden"); } catch {} try { section.remove(); } catch {} },
      });
      return;
    }
    card.setAttribute("data-maomao-effort", "crystal"); valueEl.textContent = "Auto"; valueEl.style.color = detectHostDark() ? "#f8fafc" : "#1e1b4b";
    slot.appendChild(buildCrystalBarDom()); popup.appendChild(section);
    mountedPopups.set(popup, {
      root: section, mode: "crystal",
      refreshVisualOnly() { card.setAttribute("data-surface", detectSurfaceMode()); valueEl.style.color = detectHostDark() ? "#f8fafc" : "#1e1b4b"; },
      cleanup() { try { section.remove(); } catch {} },
    });
  }

  function cleanupDetached() {
    for (const [popup, entry] of [...mountedPopups.entries()]) {
      if (!popup.isConnected || !entry.root?.isConnected) { entry.cleanup(); mountedPopups.delete(popup); }
    }
  }
  function unmountAll() { for (const [, e] of [...mountedPopups.entries()]) e.cleanup(); mountedPopups.clear(); }

  function scanPopups() {
    if (!active) return;
    cleanupDetached();
    if (!cfg.enabled || cfg.mode === "off" || (cfg.mode === "auto" && hasExternalSlider())) { unmountAll(); return; }
    const agPanels = Array.from(document.querySelectorAll?.('[data-testid="model-selector-panel"]') || []);
    const curTrigLabel = getCurrentModelLabel();
    const triggerChanged = Boolean(curTrigLabel && curTrigLabel !== lastTriggerLabel);
    if (triggerChanged) lastTriggerLabel = curTrigLabel;
    for (const panel of agPanels) {
      if (!mountedPopups.has(panel)) mountOnAntigravityPanel(panel);
      else if (triggerChanged) mountedPopups.get(panel).syncFromTrigger?.();
    }
    if (agPanels.length > 0) return;

    for (const popup of document.querySelectorAll?.('[role="menu"], [role="listbox"]') || []) {
      if (!popup || mountedPopups.has(popup) || popup.closest?.("[data-maomao-telemetry-popover], #agy-maomao-telemetry-popover-host, #agy-maomao-dashboard-host")) continue;
      if (popup.querySelector?.('[data-testid="model-selector-effort-option"], [data-testid="orchestrator-picker-effort"], [data-testid="orchestrator-picker-row"]')) continue;
      const effortItems = [], seen = new Set();
      for (const cand of popup.querySelectorAll?.('[role="menuitem"], [role="menuitemradio"], [role="option"], button') || []) {
        const info = classifyEffortItem(cand);
        if (info && !seen.has(info.key)) { seen.add(info.key); effortItems.push(info); }
      }
      if (effortItems.length >= 2) { mountStandaloneMenu(popup, effortItems); continue; }
      if (cfg.crystalOrchestrator && AUTO_ORCH_RE.test(curTrigLabel) && AUTO_ORCH_RE.test(String(popup.textContent || ""))) mountStandaloneMenu(popup, []);
    }
  }

  const SKIP_MUT_SEL = '[data-lexical-editor="true"], [contenteditable="true"], textarea, input, [data-testid="agent-response"], .monaco-editor, .cm-editor, .xterm, [data-agy-maomao-ui], #agy-maomao-pet-root, [data-maomao-effort], [data-maomao-effort-section]';
  function scheduleScan() { if (active && !scanTimer) scanTimer = setTimeout(() => { scanTimer = 0; scanPopups(); }, 45); }

  if (typeof MutationObserver === "function") {
    observer = new MutationObserver((records) => {
      if (!active || !Array.isArray(records) || !records.length) return;
      for (let i = 0; i < records.length; i++) {
        const t = records[i]?.target, el = t?.nodeType === 3 ? t.parentElement : t;
        if (!el || typeof el.closest !== "function") { scheduleScan(); return; }
        if (el.closest(SKIP_MUT_SEL)) continue;
        const ep = el.closest('[data-testid="model-selector-panel"]');
        if (ep && mountedPopups.has(ep)) continue;
        scheduleScan(); return;
      }
    });
    try { observer.observe(document.body, { childList: true, subtree: true }); } catch {}

    themeAttrObs = new MutationObserver(() => {
      if (!active || !cfg.enabled || cfg.mode === "off") return;
      const key = `${detectSurfaceMode()}:${cfg.themeStyle}`;
      if (key === lastCssKey) return;
      ensureStyle();
      for (const entry of mountedPopups.values()) entry.refreshVisualOnly?.();
    });
    try {
      if (document.documentElement) themeAttrObs.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
      if (document.body) themeAttrObs.observe(document.body, { attributes: true, attributeFilter: ["class", "data-theme"] });
    } catch {}
  }

  addDocListener(document, "click", (e) => {
    if (!active || e?.target?.closest?.(SKIP_MUT_SEL)) return;
    if (e?.target?.closest?.('[data-testid="model-selector-trigger"]')) scheduleScan();
  }, true);

  function update(nextConfig) {
    cfg = normalizeConfig(nextConfig);
    if (!cfg.enabled || cfg.mode === "off") { unmountAll(); return status(); }
    ensureStyle();
    for (const entry of mountedPopups.values()) entry.refreshVisualOnly?.();
    scanPopups();
    return status();
  }

  function destroy() {
    active = false;
    if (scanTimer) { clearTimeout(scanTimer); scanTimer = 0; }
    try { observer?.disconnect(); } catch {} observer = null;
    try { themeAttrObs?.disconnect(); } catch {} themeAttrObs = null;
    for (const [t, type, fn, opts] of docListeners) try { t.removeEventListener(type, fn, opts); } catch {}
    docListeners.length = 0;
    unmountAll();
    document.getElementById?.(STYLE_ID)?.remove?.();
    lastCssKey = ""; lastTriggerLabel = ""; cachedEditableEl = null;
    delete window[KEY];
    return { removed: true };
  }

  function status() {
    return {
      applied: active, rev: REV, owner: cfg.owner, enabled: cfg.enabled, mode: cfg.mode,
      surfaceMode: detectSurfaceMode(), yielded: cfg.mode === "auto" && hasExternalSlider(),
      mountedCount: mountedPopups.size, modes: [...mountedPopups.values()].map((m) => m.mode),
    };
  }

  if (cfg.enabled && cfg.mode !== "off") { ensureStyle(); scanPopups(); }
  const handle = { rev: REV, owner: cfg.owner, lastSeen: Date.now(), touch() { handle.lastSeen = Date.now(); return true; }, update, destroy, status, rescan: scanPopups, getMemory: readMemory };
  window[KEY] = handle;
  return status();
}

module.exports = { EFFORT_SLIDER_REV: 7, installEffortSlider };
