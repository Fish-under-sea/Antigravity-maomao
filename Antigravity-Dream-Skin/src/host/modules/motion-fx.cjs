// MIT License — Clean-room 0fps optical motion effects module for Antigravity Star Suite.
// Serialized into the Antigravity host window via CDP (Function.prototype.toString()).

const MOTION_FX_REV = 2;
const MOTION_FX_GLOBAL_KEY = "__agyMaomaoMotionFx";

function installMotionFx(rawConfig) {
  const GLOBAL_KEY = "__agyMaomaoMotionFx", FX_REV = 2;
  const STYLE_ID = "agy-maomao-motion-fx-style", AURA_ID = "agy-maomao-semantic-aura", CARET_ID = "agy-maomao-smooth-caret";
  const INK_TIERS = 5, INK_DURATION_MS = 380, INK_MAX_SLICES = 24, INK_MAX_CHUNK_CHARS = 600;
  const AURA_DURATION_MS = 1400, LONG_TASK_MS = 3500, HOST_SIGNAL_DEBOUNCE_MS = 400, RAPID_KEY_MS = 55;
  const TITLE_BADGE_RE = /^\(\d+\)\s+/;
  const EDITOR_IGNORE_SEL = '[data-lexical-editor="true"], [contenteditable="true"], textarea, input, .monaco-editor, .cm-editor, .xterm, #agy-maomao-pet-root';
  const COMPOSER_IGNORE_SEL = '[data-lexical-editor="true"], [contenteditable="true"], textarea, input, .surface-composer, .monaco-editor, .cm-editor, .xterm, #agy-maomao-pet-root';
  const ASSISTANT_RESP_SEL = '[data-testid="agent-response"], [data-markdown-root], .prose, .markdown-body, [role="article"], [data-message-role="assistant"]';

  const win = typeof window !== "undefined" ? window : globalThis;
  const doc = typeof document !== "undefined" ? document : null;
  if (!doc) return { applied: false, reason: "no-document", rev: FX_REV };

  function normalizeConfig(input, prev) {
    const src = input && typeof input === "object" ? input : {};
    const m = Object.assign({}, prev || {}, src, src.motionFx && typeof src.motionFx === "object" ? src.motionFx : {});
    const on = m.enabled !== false;
    return {
      owner: typeof m.owner === "string" && m.owner ? m.owner : prev?.owner || "maomao-motion-fx",
      enabled: on, inkStreamFade: on && m.inkStreamFade !== false, semanticAura: on && m.semanticAura !== false,
      smoothCaret: on && Boolean(m.smoothCaret), unreadBadge: on && m.unreadBadge !== false, reducedMotion: Boolean(m.reducedMotion),
      longTaskMs: Number.isFinite(Number(m.longTaskMs)) && Number(m.longTaskMs) >= 0 ? Number(m.longTaskMs) : LONG_TASK_MS,
      signalDebounceMs: Number.isFinite(Number(m.signalDebounceMs)) && Number(m.signalDebounceMs) >= 0 ? Number(m.signalDebounceMs) : HOST_SIGNAL_DEBOUNCE_MS,
    };
  }

  const initialCfg = normalizeConfig(rawConfig, null);
  if (win[GLOBAL_KEY]) {
    const ex = win[GLOBAL_KEY];
    if (ex.owner === initialCfg.owner && ex.rev === FX_REV && ex.status?.().applied) { ex.touch?.(); ex.update(rawConfig); return ex.status(); }
    try { ex.destroy(); } catch {}
  }

  let cfg = initialCfg, destroyed = false;
  let windowFocused = typeof doc.hasFocus === "function" ? doc.hasFocus() !== false : true;
  let docHidden = Boolean(doc.hidden);

  const cleanups = [];
  const on = (t, evt, fn, opts) => {
    if (!t?.addEventListener) return;
    t.addEventListener(evt, fn, opts);
    cleanups.push(() => { try { t.removeEventListener?.(evt, fn, opts); } catch {} });
  };

  const rafFn = typeof win.requestAnimationFrame === "function" ? win.requestAnimationFrame.bind(win) : typeof requestAnimationFrame === "function" ? requestAnimationFrame : (fn) => setTimeout(() => fn(Date.now()), 16);
  const cafFn = typeof win.cancelAnimationFrame === "function" ? win.cancelAnimationFrame.bind(win) : typeof cancelAnimationFrame === "function" ? cancelAnimationFrame : (id) => clearTimeout(id);
  const nowFn = typeof win.performance?.now === "function" ? () => win.performance.now() : typeof performance?.now === "function" ? () => performance.now() : () => Date.now();

  for (const id of [STYLE_ID, AURA_ID, CARET_ID]) try { doc.getElementById?.(id)?.remove?.(); } catch {}

  const styleEl = doc.createElement("style");
  styleEl.id = STYLE_ID;
  styleEl.textContent = `::highlight(agy-ink-0){color:color-mix(in srgb,currentColor 18%,transparent);}::highlight(agy-ink-1){color:color-mix(in srgb,currentColor 36%,transparent);}::highlight(agy-ink-2){color:color-mix(in srgb,currentColor 56%,transparent);}::highlight(agy-ink-3){color:color-mix(in srgb,currentColor 76%,transparent);}::highlight(agy-ink-4){color:color-mix(in srgb,currentColor 90%,transparent);}
#${AURA_ID}{position:fixed;inset:0;pointer-events:none;z-index:2147482900;opacity:0;contain:strict;transition:opacity 260ms ease;}
#${AURA_ID}[data-aura="approval"]{background:linear-gradient(180deg,rgba(251,191,36,.24) 0%,transparent 14%,transparent 86%,rgba(245,158,11,.2) 100%),linear-gradient(90deg,rgba(245,158,11,.22) 0%,transparent 10%,transparent 90%,rgba(251,191,36,.22) 100%);box-shadow:inset 0 0 28px rgba(245,158,11,.42),inset 0 0 0 2px rgba(251,191,36,.55);}
#${AURA_ID}[data-aura="error"]{background:linear-gradient(180deg,rgba(244,63,94,.26) 0%,transparent 14%,transparent 86%,rgba(236,72,153,.22) 100%),linear-gradient(90deg,rgba(244,63,94,.22) 0%,transparent 10%,transparent 90%,rgba(236,72,153,.22) 100%);box-shadow:inset 0 0 30px rgba(244,63,94,.44),inset 0 0 0 2px rgba(251,113,133,.58);}
#${AURA_ID}[data-aura="complete"]{background:linear-gradient(180deg,rgba(168,142,229,.24) 0%,transparent 14%,transparent 86%,rgba(52,211,153,.24) 100%),linear-gradient(90deg,rgba(168,142,229,.22) 0%,transparent 10%,transparent 90%,rgba(52,211,153,.24) 100%);box-shadow:inset 0 0 28px rgba(132,188,214,.4),inset 0 0 0 2px rgba(134,239,172,.52);}
#${AURA_ID}[data-phase="pulse"]{animation:agy-maomao-aura-pulse 1400ms ease-out 1 forwards;}
#${AURA_ID}[data-phase="settled"]{animation:none;opacity:.34;}
@keyframes agy-maomao-aura-pulse{0%{opacity:0;}24%{opacity:.95;}58%{opacity:.48;}80%{opacity:.82;}100%{opacity:0;}}
[data-agy-smooth-caret="1"]{caret-color:transparent !important;}
#${CARET_ID}{position:fixed;left:0;top:0;width:2px;height:18px;border-radius:999px;pointer-events:none;z-index:2147482950;opacity:0;background:linear-gradient(180deg,#c4b5fd,var(--primary,#a88ee5));box-shadow:0 0 8px rgba(168,142,229,.7);transform:translate3d(-9999px,-9999px,0);transition:transform 65ms cubic-bezier(.22,1,.36,1),height 65ms ease,opacity 120ms ease;}
#${CARET_ID}[data-visible="true"]{opacity:1;will-change:transform;}
#${CARET_ID}[data-snap="true"]{transition:none !important;}
@media (prefers-reduced-motion:reduce){#${AURA_ID}[data-phase="pulse"]{animation:none;opacity:.35;}#${CARET_ID}{transition:none;}}`;
  (doc.head || doc.documentElement).append(styleEl);

  // ---- Effect 1: Ink Stream Fade (StaticRange preferred, tier-diff gated) ----
  const cssRegistry = win.CSS?.highlights || (typeof CSS !== "undefined" ? CSS?.highlights : null) || null;
  const HighlightCtor = typeof win.Highlight === "function" ? win.Highlight : typeof Highlight === "function" ? Highlight : null;
  const StaticRangeCtor = typeof win.StaticRange === "function" ? win.StaticRange : typeof StaticRange === "function" ? StaticRange : null;
  const inkSupported = Boolean(cssRegistry && HighlightCtor && (StaticRangeCtor || typeof doc.createRange === "function"));
  const knownTextLen = new WeakMap(), activeInkSlices = [];
  let inkRafId = null, inkHighlightRegistered = false, inkDirty = false;

  function makeRange(node, start, end) {
    if (StaticRangeCtor) return new StaticRangeCtor({ startContainer: node, startOffset: start, endContainer: node, endOffset: end });
    const r = doc.createRange(); r.setStart(node, start); r.setEnd(node, end); return r;
  }
  function clearInkHighlights() {
    if (inkRafId !== null) { cafFn(inkRafId); inkRafId = null; }
    activeInkSlices.length = 0; inkDirty = false;
    if (cssRegistry && inkHighlightRegistered) {
      for (let i = 0; i < INK_TIERS; i++) try { cssRegistry.delete("agy-ink-" + i); } catch {}
      inkHighlightRegistered = false;
    }
  }
  const isNodeInSel = (n, sel) => { const el = n?.nodeType === 1 ? n : n?.parentElement; return Boolean(el?.closest?.(sel)); };

  function stepInkFrame(ts) {
    inkRafId = null;
    if (destroyed || !cfg.inkStreamFade || !inkSupported || docHidden || cfg.reducedMotion) { clearInkHighlights(); return; }
    const now = typeof ts === "number" ? ts : nowFn();
    let writeIdx = 0, changed = inkDirty;
    const buckets = [[], [], [], [], []];
    for (let i = 0; i < activeInkSlices.length; i++) {
      const s = activeInkSlices[i];
      if (!s.node || s.node.isConnected === false) { changed = true; continue; }
      const len = (s.node.nodeValue || "").length;
      if (s.start >= len) { changed = true; continue; }
      const prog = (now - s.bornAt) / INK_DURATION_MS;
      if (prog >= 1) { changed = true; continue; }
      const tier = Math.max(0, Math.min(INK_TIERS - 1, Math.floor(prog * INK_TIERS)));
      if (tier !== s.lastTier) { s.lastTier = tier; changed = true; }
      s.clampedEnd = Math.min(s.end, len);
      activeInkSlices[writeIdx++] = s;
    }
    activeInkSlices.length = writeIdx;
    if (activeInkSlices.length === 0) { clearInkHighlights(); return; }
    if (changed) {
      inkDirty = false;
      for (let i = 0; i < activeInkSlices.length; i++) {
        const s = activeInkSlices[i];
        try { buckets[s.lastTier].push(makeRange(s.node, s.start, s.clampedEnd)); } catch {}
      }
      for (let t = 0; t < INK_TIERS; t++) {
        const key = "agy-ink-" + t;
        try {
          if (buckets[t].length) { cssRegistry.set(key, new HighlightCtor(...buckets[t])); inkHighlightRegistered = true; }
          else cssRegistry.delete(key);
        } catch {}
      }
    }
    inkRafId = rafFn(stepInkFrame);
  }

  function enqueueInkTextNode(textNode, oldValue) {
    if (!cfg.inkStreamFade || !inkSupported || docHidden || cfg.reducedMotion) return;
    const parent = textNode?.nodeType === 3 ? textNode.parentElement : null;
    if (!parent || (parent.closest && (parent.closest(COMPOSER_IGNORE_SEL + ", pre, code") || !parent.closest(ASSISTANT_RESP_SEL)))) return;
    const len = (textNode.nodeValue || "").length;
    const prev = knownTextLen.has(textNode) ? knownTextLen.get(textNode) : typeof oldValue === "string" ? oldValue.length : 0;
    knownTextLen.set(textNode, len);
    if (len <= prev || len - prev > INK_MAX_CHUNK_CHARS) return;
    activeInkSlices.push({ node: textNode, start: prev, end: len, clampedEnd: len, bornAt: nowFn(), lastTier: -1 });
    if (activeInkSlices.length > INK_MAX_SLICES) activeInkSlices.splice(0, activeInkSlices.length - INK_MAX_SLICES);
    inkDirty = true;
    if (inkRafId === null) inkRafId = rafFn(stepInkFrame);
  }

  function collectTextNodes(node, out, limit) {
    if (!node || out.length >= limit) return;
    if (node.nodeType === 3) { out.push(node); return; }
    const list = node.childNodes || node.children || [];
    for (let i = 0; i < list.length && out.length < limit; i++) collectTextNodes(list[i], out, limit);
  }

  // ---- Effect 2: Semantic Edge Aura ----
  const auraEl = doc.createElement("div"); auraEl.id = AURA_ID; auraEl.setAttribute("aria-hidden", "true");
  (doc.body || doc.documentElement).append(auraEl);
  let auraTimer = null, currentAura = "", currentAuraPhase = "idle";
  const lastAuraByKind = { approval: 0, error: 0, complete: 0 };

  function clearAura() {
    clearTimeout(auraTimer); auraTimer = null; currentAura = ""; currentAuraPhase = "idle";
    auraEl.removeAttribute("data-aura"); auraEl.removeAttribute("data-phase");
  }
  function triggerAura(kind, opts) {
    if (destroyed || !cfg.semanticAura || (kind !== "approval" && kind !== "error" && kind !== "complete")) return false;
    const now = Date.now();
    if (!opts?.force && now - (lastAuraByKind[kind] || 0) < 2800) return false;
    lastAuraByKind[kind] = now; clearTimeout(auraTimer);
    currentAura = kind; currentAuraPhase = "pulse";
    auraEl.setAttribute("data-aura", kind); auraEl.setAttribute("data-phase", "pulse");
    const settle = Boolean(opts?.settle) || kind === "approval";
    auraTimer = setTimeout(() => {
      auraTimer = null;
      if (destroyed || !cfg.semanticAura) { clearAura(); return; }
      if (settle && currentAura === kind) { currentAuraPhase = "settled"; auraEl.setAttribute("data-phase", "settled"); }
      else clearAura();
    }, cfg.reducedMotion ? 80 : AURA_DURATION_MS + 40);
    return true;
  }

  // ---- Effect 3: FastDOM Smooth Caret (zero listeners when smoothCaret === false) ----
  const caretEl = doc.createElement("div"); caretEl.id = CARET_ID; caretEl.setAttribute("aria-hidden", "true");
  (doc.body || doc.documentElement).append(caretEl);
  let caretRafId = null, caretSnapTimer = null, isComposing = false, caretHostEl = null;
  let caretVisible = false, caretSnapping = false, lastKeydownAt = 0, lastCaretRect = null, caretListenersBound = false;
  const caretCleanups = [];

  function isComposerEditable(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.closest?.(".monaco-editor, .cm-editor, .xterm, #agy-maomao-pet-root")) return false;
    return Boolean(el.closest?.('[data-lexical-editor="true"]') || el.getAttribute?.("data-lexical-editor") === "true" || el.getAttribute?.("contenteditable") === "true" || (el.tagName === "TEXTAREA" && (!el.closest || el.closest('.surface-composer, [data-testid="composer"]'))));
  }
  const clearCaretSnap = () => { clearTimeout(caretSnapTimer); caretSnapTimer = null; caretSnapping = false; caretEl.removeAttribute("data-snap"); };
  const enableCaretSnap = () => { caretSnapping = true; caretEl.setAttribute("data-snap", "true"); clearTimeout(caretSnapTimer); caretSnapTimer = setTimeout(clearCaretSnap, 120); };
  function hideSmoothCaret() {
    if (caretRafId !== null) { cafFn(caretRafId); caretRafId = null; }
    clearCaretSnap();
    if (caretHostEl) { try { caretHostEl.removeAttribute?.("data-agy-smooth-caret"); } catch {} caretHostEl = null; }
    caretVisible = false; caretEl.setAttribute("data-visible", "false");
  }
  function runSmoothCaretTick() {
    caretRafId = null;
    if (destroyed || !cfg.smoothCaret || isComposing || docHidden || !windowFocused) { hideSmoothCaret(); return; }
    const active = doc.activeElement;
    if (!isComposerEditable(active)) { hideSmoothCaret(); return; }
    let measured = null;
    try {
      const sel = typeof win.getSelection === "function" ? win.getSelection() : doc.getSelection?.();
      if (sel?.rangeCount > 0 && sel.isCollapsed) {
        const range = sel.getRangeAt(0), rects = range.getClientRects?.(), rect = rects?.length ? rects[0] : range.getBoundingClientRect?.();
        if (rect && (rect.height > 0 || rect.left > 0 || rect.top > 0)) measured = { x: Math.round(rect.left), y: Math.round(rect.top), h: Math.max(14, Math.min(36, Math.round(rect.height || 18))) };
      }
      if (!measured && active.getBoundingClientRect) {
        const box = active.getBoundingClientRect();
        if (box?.height > 0) measured = { x: Math.round(box.left + 8), y: Math.round(box.top + Math.max(4, (box.height - 18) / 2)), h: 18 };
      }
    } catch {}
    if (!measured) { hideSmoothCaret(); return; }
    if (caretHostEl && caretHostEl !== active) try { caretHostEl.removeAttribute?.("data-agy-smooth-caret"); } catch {}
    caretHostEl = active;
    try { active.setAttribute?.("data-agy-smooth-caret", "1"); } catch {}
    lastCaretRect = measured; caretVisible = true;
    caretEl.style.height = measured.h + "px";
    caretEl.style.transform = `translate3d(${measured.x}px, ${measured.y}px, 0)`;
    caretEl.setAttribute("data-visible", "true");
  }
  const scheduleSmoothCaret = () => { if (!destroyed && cfg.smoothCaret && !isComposing && !docHidden && windowFocused && caretRafId === null) caretRafId = rafFn(runSmoothCaretTick); };
  function detachSmoothCaretListeners() {
    if (!caretListenersBound) return;
    caretListenersBound = false;
    for (const off of caretCleanups) try { off(); } catch {}
    caretCleanups.length = 0;
  }
  function attachSmoothCaretListeners() {
    if (caretListenersBound || destroyed || typeof doc.addEventListener !== "function") return;
    caretListenersBound = true;
    const bind = (evt, fn, opts) => { doc.addEventListener(evt, fn, opts); caretCleanups.push(() => { try { doc.removeEventListener?.(evt, fn, opts); } catch {} }); };
    bind("compositionstart", () => { isComposing = true; hideSmoothCaret(); });
    bind("compositionend", () => { isComposing = false; scheduleSmoothCaret(); });
    bind("keydown", (e) => {
      const now = Date.now();
      if (e?.key === "Backspace" || e?.key === "Delete" || e?.repeat || now - lastKeydownAt < RAPID_KEY_MS) enableCaretSnap();
      lastKeydownAt = now;
    }, true);
    bind("selectionchange", scheduleSmoothCaret);
    for (const evt of ["input", "mouseup", "focusin", "focusout"]) bind(evt, scheduleSmoothCaret, true);
  }
  const syncSmoothCaretBinding = () => { if (cfg.smoothCaret && !destroyed) attachSmoothCaretListeners(); else { detachSmoothCaretListeners(); hideSmoothCaret(); } };

  // ---- Effect 4: Unread Title Badge ----
  let unreadCount = 0;
  function applyUnreadTitle() {
    if (typeof doc.title !== "string") return;
    const base = doc.title.replace(TITLE_BADGE_RE, "");
    if (cfg.unreadBadge && unreadCount > 0) doc.title = `(${unreadCount}) ${base}`;
    else if (TITLE_BADGE_RE.test(doc.title)) doc.title = base;
  }
  const clearUnreadBadge = () => { unreadCount = 0; applyUnreadTitle(); };

  // ---- Shared Host State Observer (zero characterDataOldValue string cloning!) ----
  let agentRunning = false, runStartedAt = 0, approvalActive = false, errorActive = false;
  let lastEditorMutationAt = 0, stateDebounceTimer = null, mutObserver = null, mutObsCharData = false, inspectCalls = 0;
  const isElVisible = (el) => Boolean(el && !el.disabled && el.getAttribute?.("aria-hidden") !== "true" && el.getAttribute?.("hidden") == null && el.style?.display !== "none" && el.style?.visibility !== "hidden");
  function hasVisibleMatchIn(scope, sel) {
    try {
      const first = scope?.querySelector?.(sel);
      if (!first) return false;
      if (isElVisible(first)) return true;
      for (const el of scope.querySelectorAll?.(sel) || []) if (isElVisible(el)) return true;
    } catch {}
    return false;
  }

  function inspectHostSignals() {
    if (destroyed || (!cfg.semanticAura && !cfg.unreadBadge)) return;
    inspectCalls++;
    const footer = doc.querySelector?.('.agy-composer-footer, [data-testid="input-box-bottom-toolbar"]');
    const running = (footer && hasVisibleMatchIn(footer, '[data-testid*="stop"], [data-testid*="cancel"]')) || hasVisibleMatchIn(doc, '[data-testid*="stop"], [data-testid*="cancel"]');
    if (running && !agentRunning) { agentRunning = true; runStartedAt = Date.now(); }
    else if (!running && agentRunning) {
      const elapsed = Date.now() - runStartedAt, wasAway = !windowFocused || docHidden;
      agentRunning = false;
      if (wasAway && cfg.unreadBadge) { unreadCount++; applyUnreadTitle(); }
      if (cfg.semanticAura && (elapsed >= cfg.longTaskMs || wasAway)) triggerAura("complete");
    }
    if (!cfg.semanticAura) return;
    const approval = hasVisibleMatchIn(doc, '[data-testid*="approve"], [data-testid*="permission-action"], [data-testid*="confirm-command"]');
    const hasErr = hasVisibleMatchIn(doc, '[role="alert"], [data-testid*="error-banner"], [data-testid*="retry-turn"]');
    if (approval && !approvalActive) { approvalActive = true; triggerAura("approval", { settle: true }); }
    else if (!approval && approvalActive) { approvalActive = false; if (currentAura === "approval") clearAura(); }
    if (hasErr && !errorActive) { errorActive = true; triggerAura("error"); } else if (!hasErr && errorActive) errorActive = false;
  }

  function scheduleHostSignalInspect() {
    if (destroyed || (!cfg.semanticAura && !cfg.unreadBadge)) return;
    const since = Date.now() - lastEditorMutationAt;
    const wait = Math.max(cfg.signalDebounceMs, since < cfg.signalDebounceMs ? cfg.signalDebounceMs - since : 0);
    if (stateDebounceTimer) clearTimeout(stateDebounceTimer);
    stateDebounceTimer = setTimeout(() => {
      stateDebounceTimer = null;
      if (Date.now() - lastEditorMutationAt < cfg.signalDebounceMs) { scheduleHostSignalInspect(); return; }
      inspectHostSignals();
    }, wait);
  }

  function syncMutationObserver() {
    const need = !destroyed && (cfg.inkStreamFade || cfg.semanticAura || cfg.unreadBadge);
    const wantChar = Boolean(cfg.inkStreamFade && inkSupported);
    if (!need) { try { mutObserver?.disconnect(); } catch {} mutObserver = null; return; }
    if (mutObserver && mutObsCharData === wantChar) return;
    try { mutObserver?.disconnect(); } catch {} mutObserver = null;
    const MutObs = typeof win.MutationObserver === "function" ? win.MutationObserver : typeof MutationObserver === "function" ? MutationObserver : null;
    if (!MutObs || !doc.body) return;
    mutObsCharData = wantChar;
    mutObserver = new MutObs((records) => {
      if (destroyed || !Array.isArray(records) || !records.length) return;
      let hasSignal = false;
      const canInk = Boolean(cfg.inkStreamFade && inkSupported && !docHidden && !cfg.reducedMotion);
      for (let i = 0; i < records.length; i++) {
        const rec = records[i];
        if (!rec?.target) continue;
        if (isNodeInSel(rec.target, EDITOR_IGNORE_SEL)) { lastEditorMutationAt = Date.now(); continue; }
        if (rec.type === "characterData") {
          if (canInk && !isNodeInSel(rec.target, COMPOSER_IGNORE_SEL)) enqueueInkTextNode(rec.target, rec.oldValue);
          continue;
        }
        if (rec.type === "childList" && canInk && rec.addedNodes?.length && !isNodeInSel(rec.target, COMPOSER_IGNORE_SEL)) {
          const found = [];
          for (let j = 0; j < rec.addedNodes.length && found.length < 16; j++) collectTextNodes(rec.addedNodes[j], found, 16);
          for (let k = 0; k < found.length; k++) enqueueInkTextNode(found[k], undefined);
        }
        if (isNodeInSel(rec.target, ".surface-composer")) {
          if (isNodeInSel(rec.target, '.agy-composer-footer, [data-testid="input-box-bottom-toolbar"]')) hasSignal = true;
          continue;
        }
        hasSignal = true;
      }
      if (hasSignal) scheduleHostSignalInspect();
    });
    try {
      const opts = { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled", "hidden", "aria-hidden"] };
      if (wantChar) opts.characterData = true; // Drop characterDataOldValue to avoid Blink string clones!
      mutObserver.observe(doc.body, opts);
    } catch {}
  }

  on(win, "blur", () => { windowFocused = false; hideSmoothCaret(); });
  on(win, "focus", () => { windowFocused = true; docHidden = Boolean(doc.hidden); clearUnreadBadge(); if (cfg.smoothCaret) scheduleSmoothCaret(); });
  on(doc, "visibilitychange", () => { docHidden = Boolean(doc.hidden); if (docHidden) { clearInkHighlights(); hideSmoothCaret(); } else if (windowFocused) clearUnreadBadge(); });

  function update(nextRaw) {
    if (destroyed) return status();
    cfg = normalizeConfig(nextRaw, cfg);
    if (!cfg.inkStreamFade) clearInkHighlights();
    if (!cfg.semanticAura) { clearAura(); lastAuraByKind.approval = lastAuraByKind.error = lastAuraByKind.complete = 0; }
    syncSmoothCaretBinding();
    if (!cfg.unreadBadge) clearUnreadBadge();
    syncMutationObserver();
    api.lastSeen = Date.now();
    return status();
  }
  function status() {
    return {
      applied: !destroyed && Boolean(styleEl.isConnected), rev: FX_REV, owner: cfg.owner, enabled: cfg.enabled,
      inkStreamFade: cfg.inkStreamFade, inkSupported, activeInkSlices: activeInkSlices.length,
      semanticAura: cfg.semanticAura, currentAura, currentAuraPhase,
      smoothCaret: cfg.smoothCaret, caretListenersBound, caretVisible, caretSnapping, isComposing, lastCaretRect,
      unreadBadge: cfg.unreadBadge, unreadCount, inspectCalls,
      idleZeroFps: inkRafId === null && caretRafId === null && currentAuraPhase !== "pulse",
    };
  }
  function destroy() {
    if (destroyed) return { removed: true };
    destroyed = true;
    clearInkHighlights(); clearAura(); detachSmoothCaretListeners(); hideSmoothCaret(); clearUnreadBadge();
    clearTimeout(stateDebounceTimer); stateDebounceTimer = null;
    try { mutObserver?.disconnect(); } catch {} mutObserver = null;
    for (const off of cleanups) try { off(); } catch {} cleanups.length = 0;
    for (const el of [styleEl, auraEl, caretEl]) try { el.remove?.(); } catch {}
    if (win[GLOBAL_KEY] === api) delete win[GLOBAL_KEY];
    return { removed: true };
  }

  const api = { rev: FX_REV, owner: cfg.owner, lastSeen: Date.now(), touch() { api.lastSeen = Date.now(); return true; }, update, triggerAura, getUnreadCount: () => unreadCount, status, destroy };
  win[GLOBAL_KEY] = api;
  syncSmoothCaretBinding(); syncMutationObserver(); inspectHostSignals();
  return status();
}

module.exports = { installMotionFx, MOTION_FX_REV, MOTION_FX_GLOBAL_KEY };
