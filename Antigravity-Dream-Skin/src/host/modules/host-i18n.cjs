"use strict";

/**
 * Antigravity Dream Skin — Pure MIT Host & Swarm Runtime i18n Engine
 *
 * Exports self-contained CDP-injectable functions (`fn.toString()`):
 * - installHostI18n(config)  -> mounts `window.__agyMaomaoHostI18n`
 * - installSwarmI18n(config) -> mounts `window.__agyMaomaoSwarmI18n`
 */

const {
  HOST_EXACT_MAP,
  HOST_PATTERN_RULES,
  SWARM_EXACT_MAP,
  SWARM_PATTERN_RULES,
  PROTECTED_MODEL_OR_EFFORT_RE,
  isProtectedModelOrEffortText,
} = require("./i18n-dict.cjs");

const HOST_I18N_KEY = "__agyMaomaoHostI18n";
const SWARM_I18N_KEY = "__agyMaomaoSwarmI18n";
const HOST_I18N_REV = 4;
const SWARM_I18N_REV = 2;

function buildLowerDict(exactMap) {
  const out = {};
  for (const [k, v] of Object.entries(exactMap)) {
    const lk = k.toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(out, lk)) out[lk] = v;
  }
  return out;
}

function buildInstaller({
  fnName,
  globalKey,
  rev,
  exactMap,
  patternRules,
  textExcludeSelector,
  attrExcludeSelector,
  thirdPartyCheckExpr,
  isSwarm,
}) {
  const lowerExactJson = JSON.stringify(buildLowerDict(exactMap));
  const rulesJson = JSON.stringify(patternRules.map((r) => [r.regex.source, r.regex.flags || "", r.replacement]));
  const protSrcJson = JSON.stringify(PROTECTED_MODEL_OR_EFFORT_RE.source);
  const protFlagsJson = JSON.stringify(PROTECTED_MODEL_OR_EFFORT_RE.flags || "i");

  const source = `return function ${fnName}(config) {
  const cfg0 = config && typeof config === "object" ? config : {};
  const KEY = ${JSON.stringify(globalKey)};
  const REV = ${rev};
  const IS_SWARM = ${isSwarm ? "true" : "false"};
  const PROTECTED_RE = new RegExp(${protSrcJson}, ${protFlagsJson});
  const ASCII_RE = /[A-Za-z]/;
  const EXACT_LOWER = ${lowerExactJson};
  const BASE_DICT_SIZE = Object.keys(EXACT_LOWER).length;
  const PATTERN_RULES = ${rulesJson}.map((r) => ({ regex: new RegExp(r[0], r[1]), replacement: r[2] }));
  const TEXT_EXCLUDED = ${JSON.stringify(textExcludeSelector)};
  const ATTR_EXCLUDED = ${JSON.stringify(attrExcludeSelector)};
  const ATTRS = ["placeholder", "title", "aria-label"];
  const FAST_SKIP_SEL = '[data-lexical-editor="true"],[contenteditable="true"],[contenteditable=""],textarea,input,.monaco-editor,.cm-editor,.xterm,[data-testid="agent-response"],[data-markdown-root],.prose,.markdown-body,pre,code,[data-agy-maomao-ui],#agy-maomao-pet-root';
  const STRING_CACHE = new Map();
  const MAX_STRING_CACHE = 4000;
  const cachePut = (k, v) => {
    if (STRING_CACHE.size >= MAX_STRING_CACHE) {
      const first = STRING_CACHE.keys().next().value;
      if (first !== undefined) STRING_CACHE.delete(first);
    }
    STRING_CACHE.set(k, v);
  };
  const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  function isProtectedModelOrEffortText(text) {
    if (typeof text !== "string") return false;
    const t = text.trim();
    return Boolean(t && t.length <= 96 && PROTECTED_RE.test(t));
  }

  function normalizeMode(rawCfg) {
    const s = rawCfg && typeof rawCfg === "object" ? rawCfg : {};
    const n = s.i18n && typeof s.i18n === "object" ? s.i18n : {};
    if (IS_SWARM && (s.swarmEnabled === false || n.swarmEnabled === false)) return "off";
    const m = s.mode !== undefined ? s.mode : n.mode;
    if (m === "on" || m === "off" || m === "auto") return m;
    return s.enabled === false ? "off" : "auto";
  }

  const existing = window[KEY];
  if (existing) {
    const inc = cfg0.owner || "";
    if (existing.owner && inc && existing.owner !== inc) {
      const stale = typeof existing.lastSeen === "number" && Date.now() - existing.lastSeen > 15000;
      if (!stale && !(typeof existing.rev === "number" && existing.rev < REV)) {
        return existing.status ? existing.status() : { applied: false, reason: "owned-by-other" };
      }
    }
    if ((!inc || existing.owner === inc) && existing.rev === REV && typeof existing.update === "function") {
      existing.update(cfg0);
      return existing.status();
    }
    try { existing.destroy(); } catch {}
  }

  if (typeof document === "undefined" || !document) return { applied: false, active: false, reason: "no-document" };
  if (IS_SWARM && document.readyState === "loading") return { applied: false, active: false, loading: true, reason: "loading" };

  let currentConfig = cfg0, mode = normalizeMode(cfg0), destroyed = false, active = false, yielded = false;
  let translatedTextCount = 0, translatedAttrCount = 0, trippedNodeCount = 0;
  let breakerEpoch = 1, reloadedAt = 0, rescanCount = 0, skippedMutationCount = 0, flushCount = 0;
  let extraLower = Object.create(null);
  let lastPruneAt = 0, lastThirdPartyCheckAt = 0, lastStreamAt = 0, cachedStreaming = false;
  let flushTimer = null, autoRescanTimer = null, observer = null, typingUntil = 0;
  let typingHandler = null, spaNavHandler = null, trackedRootEl = null;

  const textOriginals = new WeakMap();
  const attrOriginals = new WeakMap();
  const rewriteHistory = new WeakMap();
  const trackedTexts = new Set();
  const trackedAttrEls = new Set();
  const pendingNodes = new Set();

  function syncExtraDict(c, mergeExisting) {
    const cand = c && typeof c === "object" ? (c.dict !== undefined ? c.dict : c.extraDict) : null;
    const custom = cand && typeof cand === "object" ? (cand.exact && typeof cand.exact === "object" ? cand.exact : cand) : null;
    if (!custom) {
      if (!mergeExisting) { extraLower = Object.create(null); STRING_CACHE.clear(); }
      return false;
    }
    const next = Object.assign(Object.create(null), mergeExisting ? extraLower : null);
    let changed = !mergeExisting && Object.keys(extraLower).length > 0;
    for (const k of Object.keys(custom)) {
      if (!isProtectedModelOrEffortText(k) && typeof custom[k] === "string") {
        const lk = k.toLowerCase();
        if (next[lk] !== custom[k]) changed = true;
        next[lk] = custom[k];
      }
    }
    extraLower = next;
    if (changed) STRING_CACHE.clear();
    return changed;
  }

  function computeDictSize() {
    let extraNew = 0;
    for (const lk of Object.keys(extraLower)) if (!hasOwn(EXACT_LOWER, lk)) extraNew++;
    return BASE_DICT_SIZE + extraNew;
  }
  syncExtraDict(cfg0, false);

  const detectThirdPartyI18n = () => { try { return Boolean(${thirdPartyCheckExpr}); } catch { return false; } };

  function translateString(raw) {
    if (typeof raw !== "string") return null;
    const trimmed = raw.trim();
    if (!trimmed || !ASCII_RE.test(trimmed) || isProtectedModelOrEffortText(trimmed)) return null;
    if (STRING_CACHE.has(trimmed)) return STRING_CACHE.get(trimmed);
    const lower = trimmed.toLowerCase();
    const hit = extraLower[lower] || (hasOwn(EXACT_LOWER, lower) ? EXACT_LOWER[lower] : null);
    if (hit) { cachePut(trimmed, hit); return hit; }
    if (trimmed.length <= 260) {
      for (let i = 0; i < PATTERN_RULES.length; i++) {
        const rule = PATTERN_RULES[i];
        if (rule.regex.test(trimmed)) {
          const out = trimmed.replace(rule.regex, rule.replacement);
          if (out && out !== trimmed) { cachePut(trimmed, out); return out; }
        }
      }
    }
    cachePut(trimmed, null);
    return null;
  }

  function isElementExcluded(el, selector) {
    if (!el || el.nodeType !== 1) return false;
    try {
      if (typeof el.closest === "function") return Boolean(el.closest(selector));
      if (typeof el.matches === "function") return el.matches(selector);
    } catch {}
    return false;
  }

  function isPingPongTripped(node) {
    const rec = rewriteHistory.get(node);
    return Boolean(rec && rec.epoch === breakerEpoch && rec.trippedUntil && Date.now() < rec.trippedUntil);
  }

  function recordRewriteAndCheckBreaker(node) {
    const now = Date.now();
    let rec = rewriteHistory.get(node);
    if (!rec || rec.epoch !== breakerEpoch || now - rec.windowStart > 1500) {
      rewriteHistory.set(node, { count: 1, windowStart: now, trippedUntil: 0, epoch: breakerEpoch });
      return false;
    }
    if (++rec.count > 6) {
      if (!rec.trippedUntil || now >= rec.trippedUntil) trippedNodeCount++;
      rec.trippedUntil = now + 60000;
      return true;
    }
    return false;
  }

  function processTextNode(node) {
    if (!active || destroyed || !node || node.nodeType !== 3) return;
    const parent = node.parentElement;
    if (!parent || isElementExcluded(parent, TEXT_EXCLUDED) || isPingPongTripped(node)) return;
    const current = typeof node.nodeValue === "string" ? node.nodeValue : "";
    if (!current || !ASCII_RE.test(current)) return;
    const prev = textOriginals.get(node);
    if (prev && current === prev.translated) return;
    const original = prev && current === prev.original ? prev.original : current;
    const trimmed = original.trim();
    const zh = translateString(trimmed);
    if (zh === null) return;
    const leadIdx = original.indexOf(trimmed);
    const translated = leadIdx >= 0 ? original.slice(0, leadIdx) + zh + original.slice(leadIdx + trimmed.length) : zh;
    if (translated === current) return;
    if (recordRewriteAndCheckBreaker(node)) {
      if (prev && node.nodeValue !== prev.original) node.nodeValue = prev.original;
      return;
    }
    textOriginals.set(node, { original, translated });
    trackedTexts.add(node);
    node.nodeValue = translated;
    translatedTextCount = trackedTexts.size;
  }

  function processElementAttrs(el) {
    if (!active || destroyed || !el || el.nodeType !== 1 || isElementExcluded(el, ATTR_EXCLUDED) || isPingPongTripped(el)) return;
    if (typeof el.getAttribute !== "function" || typeof el.setAttribute !== "function") return;
    let map = attrOriginals.get(el);
    for (let i = 0; i < ATTRS.length; i++) {
      const attr = ATTRS[i];
      const current = el.getAttribute(attr);
      if (typeof current !== "string" || !ASCII_RE.test(current)) continue;
      const prev = map && map[attr];
      if (prev && current === prev.translated) continue;
      const original = prev && current === prev.original ? prev.original : current;
      const zh = translateString(original.trim());
      if (zh === null || zh === current) continue;
      if (recordRewriteAndCheckBreaker(el)) {
        if (prev) { try { el.setAttribute(attr, prev.original); } catch {} }
        return;
      }
      if (!map) { map = {}; attrOriginals.set(el, map); }
      map[attr] = { original, translated: zh };
      trackedAttrEls.add(el);
      try { el.setAttribute(attr, zh); } catch {}
      translatedAttrCount = trackedAttrEls.size;
    }
  }

  function pruneDisconnected(force) {
    const now = Date.now();
    if (!force && now - lastPruneAt < 4000) return;
    lastPruneAt = now;
    for (const n of trackedTexts) if (n.isConnected === false) trackedTexts.delete(n);
    for (const el of trackedAttrEls) if (el.isConnected === false) trackedAttrEls.delete(el);
    translatedTextCount = trackedTexts.size;
    translatedAttrCount = trackedAttrEls.size;
  }

  function walkFallback(node, budget) {
    if (!node || budget.count >= budget.limit) return;
    if (node.nodeType === 3) { processTextNode(node); budget.count++; return; }
    if (node.nodeType === 1) {
      processElementAttrs(node);
      if (isElementExcluded(node, TEXT_EXCLUDED)) return;
    }
    const list = node.childNodes || node.children || [];
    for (let i = 0; i < list.length && budget.count < budget.limit; i++) walkFallback(list[i], budget);
  }

  function walkTextNodes(root, budget) {
    if (!root || destroyed || !active) return;
    if (root.nodeType === 3) { processTextNode(root); budget.count++; return; }
    if (root.nodeType !== 1 && root.nodeType !== 9) return;
    if (root.nodeType === 1) {
      processElementAttrs(root);
      if (isElementExcluded(root, TEXT_EXCLUDED)) return;
    }
    if (typeof document.createTreeWalker === "function") {
      try {
        const canReject = typeof NodeFilter !== "undefined" && NodeFilter.SHOW_ELEMENT && NodeFilter.FILTER_REJECT && NodeFilter.FILTER_SKIP && NodeFilter.FILTER_ACCEPT;
        const walker = canReject
          ? document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
              acceptNode: (n) => {
                if (n.nodeType === 1) {
                  try { return n.matches && n.matches(TEXT_EXCLUDED) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP; } catch { return NodeFilter.FILTER_SKIP; }
                }
                return NodeFilter.FILTER_ACCEPT;
              },
            })
          : document.createTreeWalker(root, typeof NodeFilter !== "undefined" && NodeFilter.SHOW_TEXT ? NodeFilter.SHOW_TEXT : 4);
        let node;
        while ((node = walker.nextNode())) {
          processTextNode(node);
          if (++budget.count >= budget.limit) break;
        }
      } catch {
        walkFallback(root, budget);
      }
    } else {
      walkFallback(root, budget);
    }
    if (typeof root.querySelectorAll === "function") {
      try {
        const withAttrs = root.querySelectorAll("[placeholder],[title],[aria-label]");
        for (let i = 0; i < withAttrs.length; i++) processElementAttrs(withAttrs[i]);
      } catch {}
    }
  }

  function restoreAll() {
    for (const node of trackedTexts) {
      const rec = textOriginals.get(node);
      if (rec && node.isConnected !== false && node.nodeValue === rec.translated) node.nodeValue = rec.original;
      textOriginals.delete(node);
    }
    trackedTexts.clear();
    for (const el of trackedAttrEls) {
      const map = attrOriginals.get(el);
      if (map && el.isConnected !== false && typeof el.getAttribute === "function" && typeof el.setAttribute === "function") {
        for (const attr of Object.keys(map)) {
          if (map[attr] && el.getAttribute(attr) === map[attr].translated) { try { el.setAttribute(attr, map[attr].original); } catch {} }
        }
      }
      attrOriginals.delete(el);
    }
    trackedAttrEls.clear();
    translatedTextCount = 0;
    translatedAttrCount = 0;
  }

  function findAppRoot() {
    try {
      return typeof document.getElementById === "function"
        ? (document.getElementById("root") || document.getElementById("app") || null)
        : (document.querySelector?.("#root, #app") || null);
    } catch { return null; }
  }

  function isEditableElement(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.tagName === "TEXTAREA" || el.tagName === "INPUT" || el.isContentEditable === true) return true;
    if (typeof el.getAttribute === "function") {
      const ce = el.getAttribute("contenteditable");
      if (ce === "" || ce === "true" || ce === "plaintext-only" || el.getAttribute("data-lexical-editor") === "true") return true;
    }
    return false;
  }

  function isFastSkippedNode(node) {
    if (!node) return true;
    const el = node.nodeType === 1 ? node : node.parentElement;
    if (!el || el.nodeType !== 1) return true;
    const ae = document.activeElement;
    if (ae && isEditableElement(ae) && (el === ae || (typeof ae.contains === "function" && ae.contains(el)))) return true;
    return isEditableElement(el) || isElementExcluded(el, FAST_SKIP_SEL);
  }

  function isHostStreaming() {
    if (IS_SWARM || typeof document.querySelector !== "function") return false;
    const now = Date.now();
    if (now - lastStreamAt < 400) return cachedStreaming;
    lastStreamAt = now;
    try { cachedStreaming = Boolean(document.querySelector('[data-testid*="stop"], [data-testid*="cancel-generation"]')); } catch { cachedStreaming = false; }
    return cachedStreaming;
  }

  const clearTimers = () => {
    if (flushTimer !== null) { clearTimeout(flushTimer); flushTimer = null; }
    if (autoRescanTimer !== null) { clearTimeout(autoRescanTimer); autoRescanTimer = null; }
  };

  function scheduleAutoRescan() {
    if (destroyed || !active) return;
    if (autoRescanTimer !== null) { clearTimeout(autoRescanTimer); autoRescanTimer = null; }
    const now = Date.now();
    const delay = now < typingUntil ? Math.max(160, typingUntil - now + 16) : 160;
    autoRescanTimer = setTimeout(() => {
      autoRescanTimer = null;
      if (destroyed || !active) return;
      if (Date.now() < typingUntil) { scheduleAutoRescan(); return; }
      pruneDisconnected(true);
      fullScan();
    }, delay);
  }

  function scheduleFlush() {
    if (flushTimer !== null || destroyed || !active) return;
    const now = Date.now();
    const base = isHostStreaming() ? 140 : 48;
    flushTimer = setTimeout(() => flushPending(false), now < typingUntil ? Math.max(base, typingUntil - now + 16) : base);
  }

  function flushPending(ignoreTypingGrace) {
    flushTimer = null;
    if (destroyed || !active) { pendingNodes.clear(); return; }
    if (!ignoreTypingGrace) {
      const now = Date.now();
      if (now < typingUntil) { flushTimer = setTimeout(() => flushPending(false), Math.max(24, typingUntil - now + 16)); return; }
    }
    if (pendingNodes.size === 0) return;
    const nowTs = Date.now();
    if (mode === "auto" && nowTs - lastThirdPartyCheckAt >= 4000) {
      lastThirdPartyCheckAt = nowTs;
      if (detectThirdPartyI18n()) { pendingNodes.clear(); applyModeState(); return; }
    }
    flushCount++;
    const batch = Array.from(pendingNodes);
    pendingNodes.clear();
    const budget = { count: 0, limit: isHostStreaming() ? 220 : 600 };
    for (let i = 0; i < batch.length; i++) {
      const n = batch[i];
      if (!n || n.isConnected === false) continue;
      if (budget.count >= budget.limit) { pendingNodes.add(n); continue; }
      walkTextNodes(n, budget);
    }
    try { observer && typeof observer.takeRecords === "function" && observer.takeRecords(); } catch {}
    pruneDisconnected(false);
    if (pendingNodes.size > 0 && !destroyed && active) scheduleFlush();
  }

  function startObserver() {
    if (observer || destroyed || typeof MutationObserver !== "function") return;
    const target = document.body || document.documentElement;
    if (!target) return;
    if (!typingHandler && typeof document.addEventListener === "function") {
      typingHandler = (ev) => {
        if (destroyed || !active || !ev || !ev.target) return;
        const el = ev.target.nodeType === 1 ? ev.target : ev.target.parentElement;
        if (el && (isEditableElement(el) || isElementExcluded(el, '[data-lexical-editor="true"],[contenteditable="true"],[contenteditable=""],textarea,input,.monaco-editor,.cm-editor'))) {
          typingUntil = Date.now() + 220;
        }
      };
      document.addEventListener("keydown", typingHandler, { capture: true, passive: true });
      document.addEventListener("input", typingHandler, { capture: true, passive: true });
    }
    if (!spaNavHandler && typeof window.addEventListener === "function") {
      spaNavHandler = () => { if (!destroyed && active) { trackedRootEl = findAppRoot(); scheduleAutoRescan(); } };
      window.addEventListener("pageshow", spaNavHandler);
      window.addEventListener("hashchange", spaNavHandler);
      window.addEventListener("popstate", spaNavHandler);
    }
    trackedRootEl = findAppRoot();
    observer = new MutationObserver((records) => {
      if (destroyed || !active) return;
      let rootReplaced = false;
      for (let i = 0; i < records.length; i++) {
        const rec = records[i];
        if (rec.type === "characterData" && rec.target) {
          if (isFastSkippedNode(rec.target) || isElementExcluded(rec.target.parentElement, TEXT_EXCLUDED)) { skippedMutationCount++; continue; }
          pendingNodes.add(rec.target);
        } else if (rec.type === "attributes" && rec.target) {
          if (isElementExcluded(rec.target, ATTR_EXCLUDED)) { skippedMutationCount++; continue; }
          pendingNodes.add(rec.target);
        } else if (rec.type === "childList" && rec.addedNodes && rec.addedNodes.length) {
          if (!rootReplaced && (rec.target === document.body || rec.target === document.documentElement)) {
            const nextRoot = findAppRoot();
            if (nextRoot && nextRoot !== trackedRootEl) {
              trackedRootEl = nextRoot; rootReplaced = true; breakerEpoch++; trippedNodeCount = 0;
              scheduleAutoRescan(); continue;
            }
          }
          if (rec.target && (isFastSkippedNode(rec.target) || (rec.target.nodeType === 1 && isElementExcluded(rec.target, TEXT_EXCLUDED)))) {
            skippedMutationCount++; continue;
          }
          for (let j = 0; j < rec.addedNodes.length; j++) {
            const added = rec.addedNodes[j];
            if (isFastSkippedNode(added)) { skippedMutationCount++; continue; }
            pendingNodes.add(added);
          }
        }
      }
      if (pendingNodes.size > 0) scheduleFlush();
    });
    try { observer.observe(target, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS }); } catch { observer = null; }
  }

  function stopObserver() {
    clearTimers();
    pendingNodes.clear();
    if (typingHandler && typeof document.removeEventListener === "function") {
      document.removeEventListener("keydown", typingHandler, true);
      document.removeEventListener("input", typingHandler, true);
      typingHandler = null;
    }
    if (spaNavHandler && typeof window.removeEventListener === "function") {
      window.removeEventListener("pageshow", spaNavHandler);
      window.removeEventListener("hashchange", spaNavHandler);
      window.removeEventListener("popstate", spaNavHandler);
      spaNavHandler = null;
    }
    if (observer) { try { observer.disconnect(); } catch {} observer = null; }
  }

  function fullScan() {
    if (destroyed || !active) return;
    const root = document.body || document.documentElement;
    if (!root) return;
    rescanCount++;
    walkTextNodes(root, { count: 0, limit: 8000 });
    try { observer && typeof observer.takeRecords === "function" && observer.takeRecords(); } catch {}
  }

  function applyModeState() {
    if (destroyed) return;
    if (mode === "off" || (mode === "auto" && detectThirdPartyI18n())) {
      yielded = mode === "auto";
      active = false;
      stopObserver();
      restoreAll();
      return;
    }
    yielded = false;
    active = true;
    fullScan();
    startObserver();
  }

  const handle = {
    rev: REV,
    owner: cfg0.owner || "",
    lastSeen: Date.now(),
    isProtectedModelOrEffortText,
    translateText: translateString,
    touch() { handle.lastSeen = Date.now(); },
    status() {
      return {
        applied: !destroyed && (active || yielded || mode === "off"),
        active: !destroyed && active,
        yielded: !destroyed && yielded,
        mode, rev: REV, owner: handle.owner, isSwarm: IS_SWARM,
        translatedTexts: translatedTextCount, translatedAttrs: translatedAttrCount,
        trippedNodes: trippedNodeCount, trippedNodeCount, breakerEpoch,
        dictSize: computeDictSize(), reloadedAt, rescanCount,
        skippedMutations: skippedMutationCount, flushCount,
      };
    },
    update(nextCfg) {
      if (destroyed) return handle.status();
      currentConfig = nextCfg && typeof nextCfg === "object" ? nextCfg : {};
      handle.lastSeen = Date.now();
      if (currentConfig.owner) handle.owner = currentConfig.owner;
      const dictChanged = syncExtraDict(currentConfig, false);
      mode = normalizeMode(currentConfig);
      if (dictChanged) restoreAll();
      applyModeState();
      return handle.status();
    },
    reload(nextCfg) {
      if (destroyed) return handle.status();
      handle.lastSeen = Date.now();
      breakerEpoch++; trippedNodeCount = 0; clearTimers(); pendingNodes.clear();
      if (nextCfg && typeof nextCfg === "object") {
        currentConfig = Object.assign({}, currentConfig, nextCfg);
        if (nextCfg.owner) handle.owner = nextCfg.owner;
        if (nextCfg.dict !== undefined || nextCfg.extraDict !== undefined) syncExtraDict(nextCfg, nextCfg.replaceDict !== true);
        if (nextCfg.mode !== undefined || nextCfg.swarmEnabled !== undefined || nextCfg.enabled !== undefined || (nextCfg.i18n && typeof nextCfg.i18n === "object")) {
          mode = normalizeMode(currentConfig);
        }
      }
      pruneDisconnected(true);
      restoreAll();
      trackedRootEl = findAppRoot();
      applyModeState();
      reloadedAt = Date.now();
      return handle.status();
    },
    forceRescan() {
      if (destroyed) return handle.status();
      handle.lastSeen = Date.now();
      breakerEpoch++; trippedNodeCount = 0; clearTimers(); pendingNodes.clear();
      pruneDisconnected(true);
      if (active) fullScan();
      return handle.status();
    },
    flush() {
      if (!destroyed && active) { if (flushTimer !== null) { clearTimeout(flushTimer); flushTimer = null; } flushPending(true); }
      return handle.status();
    },
    destroy() {
      if (destroyed) return { removed: true };
      destroyed = true; active = false; yielded = false;
      stopObserver(); restoreAll();
      if (window[KEY] === handle) delete window[KEY];
      return { removed: true };
    },
  };

  window[KEY] = handle;
  applyModeState();
  return handle.status();
}`;

  // eslint-disable-next-line no-new-func
  return new Function(source)();
}

const HOST_TEXT_EXCLUDED = [
  "pre", "code", "kbd", "samp", "script", "style", "noscript", "textarea", "svg", "math",
  ".monaco-editor", ".monaco-diff-editor", ".view-lines", ".cm-editor", ".cm-content",
  ".xterm", ".integrated-terminal", ".code-block", ".shiki", ".hljs", "[data-markdown-root]",
  '[data-testid="planner-response-text"]', '[data-testid="user-input-step"]', '[data-testid="user-message-bubble"]',
  "[contenteditable]", '[contenteditable="true"]', "[data-no-translate]",
  '[data-testid*="diff"]', '[data-testid*="code-viewer"]', '[data-testid*="file-viewer"]',
  '[data-testid*="file-content"]', '[data-testid*="editor-content"]', '[data-testid*="terminal"]',
  '[data-testid="model-selector-trigger"]', '[data-testid*="model-name"]', '[data-testid*="model-label"]',
  '[data-testid*="effort-option"]', '[data-testid="orchestrator-picker-effort"]',
  "[data-agy-effort-slider]", "[data-maomao-effort]", "[data-agy-maomao-ui]", "[data-agy-maomao-no-i18n]",
].join(",");

const HOST_ATTR_EXCLUDED = [
  "pre", "code", "kbd", "samp", "script", "style", ".monaco-editor", ".monaco-diff-editor",
  ".cm-editor", ".xterm", "[data-markdown-root]", '[data-testid="planner-response-text"]',
  '[data-testid="user-input-step"]', "[data-no-translate]", '[data-testid="model-selector-trigger"]',
  '[data-testid*="model-name"]', '[data-testid*="effort-option"]', '[data-testid="orchestrator-picker-effort"]',
  "[data-agy-effort-slider]", "[data-maomao-effort]", "[data-agy-maomao-ui]", "[data-agy-maomao-no-i18n]",
].join(",");

const SWARM_TEXT_EXCLUDED = [
  ".msg-body", ".post-body", ".post-md", ".raw", ".raw-pre", "#ov-frame",
  ".swarm-title", ".member-name", ".agent-name", "pre", "code", "kbd", "samp",
  "script", "style", "textarea", "[contenteditable]", "[data-no-translate]",
  "[data-markdown-root]", "[data-agy-maomao-ui]", "[data-agy-maomao-no-i18n]",
].join(",");

const SWARM_ATTR_EXCLUDED = [
  ".msg-body", ".post-body", ".post-md", ".raw", ".raw-pre", "pre", "code",
  "script", "style", "[data-no-translate]", "[data-agy-maomao-ui]", "[data-agy-maomao-no-i18n]",
].join(",");

const installHostI18n = buildInstaller({
  fnName: "installHostI18n",
  globalKey: HOST_I18N_KEY,
  rev: HOST_I18N_REV,
  exactMap: HOST_EXACT_MAP,
  patternRules: HOST_PATTERN_RULES,
  textExcludeSelector: HOST_TEXT_EXCLUDED,
  attrExcludeSelector: HOST_ATTR_EXCLUDED,
  thirdPartyCheckExpr:
    "Boolean(window.__AGY_SWARM_I18N__ || window.__agyDomTranslatorInitialized || window.__agyLocalization || window.__agyI18n || window.__AGY_ZH_CN__ || (typeof document.querySelector === 'function' && document.querySelector('[data-agy-i18n],[data-ag-zh-widget],[data-agy-original-placeholder]')))",
  isSwarm: false,
});

const installSwarmI18n = buildInstaller({
  fnName: "installSwarmI18n",
  globalKey: SWARM_I18N_KEY,
  rev: SWARM_I18N_REV,
  exactMap: SWARM_EXACT_MAP,
  patternRules: SWARM_PATTERN_RULES,
  textExcludeSelector: SWARM_TEXT_EXCLUDED,
  attrExcludeSelector: SWARM_ATTR_EXCLUDED,
  thirdPartyCheckExpr:
    "Boolean(window.__AGY_SWARM_I18N__ || window.__agyLocalization || (typeof document.querySelector === 'function' && document.querySelector('[data-agy-i18n],[data-ag-zh-widget],[data-agy-swarm-i18n]')))",
  isSwarm: true,
});

module.exports = {
  installHostI18n,
  installSwarmI18n,
  HOST_I18N_KEY,
  SWARM_I18N_KEY,
  HOST_I18N_REV,
  SWARM_I18N_REV,
  isProtectedModelOrEffortText,
};
