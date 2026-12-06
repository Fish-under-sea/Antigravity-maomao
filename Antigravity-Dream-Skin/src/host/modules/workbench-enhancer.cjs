"use strict";

/**
 * Antigravity Dream Skin — Pure MIT Workbench Efficiency Enhancer Suite
 * Self-contained CDP-injectable function (`installWorkbenchEnhancer.toString()`).
 */
const WORKBENCH_KEY = "__agyMaomaoWorkbench";
const WORKBENCH_REV = 6;

function installWorkbenchEnhancer(config) {
  const KEY = "__agyMaomaoWorkbench";
  const REV = 6;
  const STYLE_ID = "agy-maomao-workbench-style";
  const CODE_FOLD_THRESHOLD = 48;
  const DIFF_CACHE_TTL_MS = 30000;
  const DIFF_CACHE_MAX = 40;
  const TRANSLATE_MAX_CONCURRENCY = 3;
  const SVG_NS = "http://www.w3.org/2000/svg";
  const RADIAL_SIZE = 256, RADIAL_HALF = 128, RADIAL_PAD = 12;
  const RADIAL_INNER_R = 44, RADIAL_OUTER_R = 114, RADIAL_DISMISS_R = 158;

  const cfg0 = config && typeof config === "object" ? config : {};
  const existing = window[KEY];
  if (existing) {
    const incomingOwner = cfg0.owner || "";
    if (existing.owner && incomingOwner && existing.owner !== incomingOwner) {
      const stale = typeof existing.lastSeen === "number" && Date.now() - existing.lastSeen > 15000;
      const upgrading = typeof existing.rev === "number" && existing.rev < REV;
      if (!stale && !upgrading) return existing.status ? existing.status() : { applied: false, reason: "owned-by-other" };
    }
    if ((!incomingOwner || existing.owner === incomingOwner) && existing.rev === REV && typeof existing.update === "function") {
      existing.update(cfg0);
      return existing.status();
    }
    try { existing.destroy(); } catch {}
  }
  if (typeof document === "undefined" || !document?.documentElement) return { applied: false, reason: "no-document" };

  function sanitizeBaseUrl(url) {
    if (typeof url !== "string") return "";
    const trimmed = url.trim().replace(/\/+$/, "");
    return /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(trimmed) ? trimmed : "";
  }

  function normalizeConfig(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const wb = src.workbench && typeof src.workbench === "object" ? src.workbench : src;
    const tt = wb.thoughtTranslate;
    return {
      owner: typeof src.owner === "string" ? src.owner : "",
      themeStyle: src.themeStyle === "official" || wb.themeStyle === "official" ? "official"
        : (src.themeStyle === "star-neko" || wb.themeStyle === "star-neko" ? "star-neko" : ""),
      sidecarBaseUrl: sanitizeBaseUrl(src.sidecarBaseUrl || wb.sidecarBaseUrl || ""),
      sidecarToken: typeof (src.sidecarToken ?? wb.sidecarToken) === "string" ? (src.sidecarToken ?? wb.sidecarToken) : "",
      workbench: {
        codeFold: wb.codeFold !== false,
        contextMenu: wb.contextMenu !== false,
        inlineDiff: wb.inlineDiff !== false,
        fullTextSearch: wb.fullTextSearch !== false,
        compactLayout: wb.compactLayout === true,
        thoughtTranslate: tt === "machine" || tt === "openai" ? tt : "off",
        thoughtView: wb.thoughtView === "bilingual" ? "bilingual" : "immersive",
        thoughtEndpoint: typeof wb.thoughtEndpoint === "string" ? wb.thoughtEndpoint.trim() : "",
        thoughtModel: typeof wb.thoughtModel === "string" ? wb.thoughtModel.trim() : "",
        thoughtApiKey: typeof wb.thoughtApiKey === "string" ? wb.thoughtApiKey : "",
      },
    };
  }

  function mk(tag, attrs, text, isSvg) {
    const node = isSvg && typeof document.createElementNS === "function" ? document.createElementNS(SVG_NS, tag) : document.createElement(tag);
    if (attrs) {
      for (const k of Object.keys(attrs)) {
        if (k === "className" && !isSvg) node.className = attrs[k];
        else if (attrs[k] != null) node.setAttribute(k, String(attrs[k]));
      }
    }
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  let state = normalizeConfig(cfg0);
  let destroyed = false, toastEl = null, toastTimer = null;

  const styleEl = mk("style", { id: STYLE_ID, "data-agy-maomao-ui": "workbench" });
  styleEl.textContent = `
html[data-agy-maomao-wb-surface="dark"]{--mm-wb-bg:rgba(20,17,32,.96);--mm-wb-sub:rgba(30,25,48,.96);--mm-wb-bd:rgba(196,170,255,.24);--mm-wb-div:rgba(196,170,255,.14);--mm-wb-fg:#f4efff;--mm-wb-mu:#c8bce8;--mm-wb-hv:rgba(164,134,240,.24);--mm-wb-row:rgba(255,255,255,.04);--mm-wb-sh:0 16px 38px rgba(0,0,0,.48);--mm-wb-btn:rgba(34,27,56,.92);--mm-wb-btnh:rgba(138,108,224,.42);--mm-wb-btnb:rgba(206,182,255,.30);--mm-wb-btnf:#f3edfc;--mm-wb-fold:rgba(16,13,28,.90);--mm-wb-abg:rgba(34,197,94,.16);--mm-wb-afg:#bbf7d0;--mm-wb-dbg:rgba(244,63,94,.16);--mm-wb-dfg:#fecdd3;--mm-wb-hbg:rgba(168,139,250,.16);--mm-wb-hfg:#ddd6fe;--mm-wb-mbg:rgba(216,180,254,.34);--mm-wb-mfg:#fff;--mm-wb-st:rgba(196,181,253,.16);--mm-wb-sth:rgba(196,181,253,.42);}
html[data-agy-maomao-wb-surface="light"]{--mm-wb-bg:rgba(252,250,255,.97);--mm-wb-sub:rgba(243,239,252,.97);--mm-wb-bd:rgba(104,82,168,.20);--mm-wb-div:rgba(104,82,168,.13);--mm-wb-fg:#1f1b33;--mm-wb-mu:#5b4e82;--mm-wb-hv:rgba(130,98,218,.14);--mm-wb-row:rgba(92,70,156,.05);--mm-wb-sh:0 12px 30px rgba(31,27,51,.13);--mm-wb-btn:rgba(245,241,255,.96);--mm-wb-btnh:rgba(138,108,224,.18);--mm-wb-btnb:rgba(124,96,198,.28);--mm-wb-btnf:#2c2150;--mm-wb-fold:rgba(248,245,255,.92);--mm-wb-abg:rgba(22,163,74,.13);--mm-wb-afg:#14532d;--mm-wb-dbg:rgba(225,29,72,.11);--mm-wb-dfg:#881337;--mm-wb-hbg:rgba(124,58,237,.11);--mm-wb-hfg:#5b21b6;--mm-wb-mbg:rgba(146,110,236,.24);--mm-wb-mfg:#1f1b33;--mm-wb-st:rgba(92,74,148,.16);--mm-wb-sth:rgba(92,74,148,.40);}
html[data-agy-maomao-wb-surface="glass-dark"]{--mm-wb-bg:rgba(22,17,40,.84);--mm-wb-sub:rgba(34,26,58,.74);--mm-wb-bd:rgba(220,196,255,.30);--mm-wb-div:rgba(220,196,255,.16);--mm-wb-fg:#f7f2ff;--mm-wb-mu:#d9c8ff;--mm-wb-hv:rgba(176,146,245,.26);--mm-wb-row:rgba(255,255,255,.055);--mm-wb-sh:0 18px 42px rgba(6,4,18,.44),inset 0 1px 0 rgba(235,218,255,.18);--mm-wb-btn:rgba(28,22,50,.86);--mm-wb-btnh:rgba(146,114,232,.42);--mm-wb-btnb:rgba(216,192,255,.36);--mm-wb-btnf:#f5efff;--mm-wb-fold:rgba(16,13,28,.86);--mm-wb-abg:rgba(34,197,94,.18);--mm-wb-afg:#bbf7d0;--mm-wb-dbg:rgba(244,63,94,.18);--mm-wb-dfg:#fecdd3;--mm-wb-hbg:rgba(168,139,250,.18);--mm-wb-hfg:#ddd6fe;--mm-wb-mbg:rgba(216,180,254,.36);--mm-wb-mfg:#fff;--mm-wb-st:rgba(216,196,255,.16);--mm-wb-sth:rgba(216,196,255,.42);}
html[data-agy-maomao-wb-surface="glass-light"]{--mm-wb-bg:rgba(252,248,255,.86);--mm-wb-sub:rgba(244,238,255,.78);--mm-wb-bd:rgba(132,104,206,.28);--mm-wb-div:rgba(132,104,206,.16);--mm-wb-fg:#1f1b33;--mm-wb-mu:#4e3d7a;--mm-wb-hv:rgba(146,114,232,.18);--mm-wb-row:rgba(124,96,204,.06);--mm-wb-sh:0 16px 36px rgba(48,34,92,.14),inset 0 1px 0 rgba(255,255,255,.76);--mm-wb-btn:rgba(250,246,255,.88);--mm-wb-btnh:rgba(146,114,232,.24);--mm-wb-btnb:rgba(132,104,206,.32);--mm-wb-btnf:#261d45;--mm-wb-fold:rgba(248,244,255,.88);--mm-wb-abg:rgba(22,163,74,.15);--mm-wb-afg:#14532d;--mm-wb-dbg:rgba(225,29,72,.13);--mm-wb-dfg:#881337;--mm-wb-hbg:rgba(124,58,237,.13);--mm-wb-hfg:#5b21b6;--mm-wb-mbg:rgba(146,110,236,.26);--mm-wb-mfg:#1f1b33;--mm-wb-st:rgba(86,66,142,.18);--mm-wb-sth:rgba(86,66,142,.44);}
html[data-agy-maomao-compact="1"] [data-testid="agent-response"],html[data-agy-maomao-compact="1"] [data-testid="agent-response"] :is([data-markdown-root],p,li,blockquote),html[data-agy-maomao-compact="1"] [data-testid="user-input-step"]{line-height:1.42 !important;}
html[data-agy-maomao-compact="1"] [data-testid="agent-response"] [data-markdown-root] :is(p,ul,ol,blockquote){margin-block:4px !important;}
html[data-agy-maomao-compact="1"] [data-testid="agent-response"] [data-markdown-root] > :not(style) + :not(style){margin-block-start:7px !important;}
html[data-agy-maomao-compact="1"] [data-testid="agent-response"] [data-markdown-root] li{margin-block:2px !important;}
pre[data-agy-maomao-foldable="1"]{position:relative;}
pre[data-agy-maomao-folded="1"]{max-height:220px !important;overflow:hidden !important;}
pre[data-agy-maomao-folded="1"]::after{content:"";position:absolute;left:0;right:0;bottom:0;height:44px;pointer-events:none;background:linear-gradient(to bottom,transparent,var(--mm-wb-fold,rgba(16,13,28,.88)));}
.agy-mm-code-fold-bar{position:sticky;top:6px;z-index:4;display:flex;justify-content:flex-end;pointer-events:none;margin-bottom:-26px;padding:2px 6px 0 0;}
.agy-mm-code-fold-btn{pointer-events:auto;display:inline-flex;align-items:center;gap:5px;height:24px;padding:0 10px;border-radius:9999px;border:1px solid var(--mm-wb-btnb);background:var(--mm-wb-btn);color:var(--mm-wb-btnf);font-size:11px;font-weight:500;line-height:1;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.16);transition:background 140ms ease;}
.agy-mm-code-fold-btn:hover{background:var(--mm-wb-btnh);}
.agy-mm-ctx-menu{position:fixed;z-index:99995;min-width:210px;max-width:300px;padding:6px;border-radius:13px;border:1px solid var(--mm-wb-bd);background:var(--mm-wb-bg);color:var(--mm-wb-fg);box-shadow:var(--mm-wb-sh);display:flex;flex-direction:column;gap:2px;font-size:12px;}
.agy-mm-ctx-title{padding:4px 8px 5px;font-size:10.5px;color:var(--mm-wb-mu);border-bottom:1px solid var(--mm-wb-div);margin-bottom:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.agy-mm-ctx-btn{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:7px 9px;border:0;border-radius:8px;background:transparent;color:inherit;font-size:12px;text-align:left;cursor:pointer;}
.agy-mm-ctx-btn:hover{background:var(--mm-wb-hv);}
.agy-mm-ctx-tag{font-size:10.5px;color:var(--mm-wb-mu);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;}
@keyframes agy-mm-radial-in{from{opacity:0;transform:scale(.84);}to{opacity:1;transform:scale(1);}}
#agy-maomao-context-menu[data-agy-maomao-radial="1"],.agy-mm-radial-menu[data-agy-maomao-radial="1"]{--mm-slice-bg:rgba(22,18,38,.95);--mm-slice-stroke:rgba(204,176,255,.34);--mm-slice-hover-bg:rgba(138,98,232,.72);--mm-slice-hover-stroke:rgba(238,218,255,.92);--mm-slice-glow:rgba(178,138,255,.45);--mm-hub-bg:rgba(15,12,28,.97);--mm-hub-hover-bg:rgba(128,92,214,.52);--mm-hub-stroke:rgba(214,188,255,.48);--mm-fg:#f7f2ff;--mm-muted:#d6c2ff;--mm-icon:#e8daff;--mm-ring-bg:transparent;--mm-ring-border:transparent;--mm-ring-inset:transparent;position:fixed !important;z-index:99995 !important;width:256px !important;height:256px !important;padding:0 !important;margin:0 !important;background:transparent !important;background-color:transparent !important;background-image:none !important;border:0 !important;border-radius:50% !important;box-shadow:none !important;outline:none !important;-webkit-backdrop-filter:none !important;backdrop-filter:none !important;overflow:visible !important;pointer-events:none;user-select:none;animation:agy-mm-radial-in 160ms cubic-bezier(.16,1,.3,1) both;filter:drop-shadow(0 16px 34px rgba(8,5,22,.46));}
#agy-maomao-context-menu[data-agy-maomao-radial="1"][data-surface="light"]{--mm-slice-bg:rgba(252,250,255,.95);--mm-slice-stroke:rgba(128,102,196,.28);--mm-slice-hover-bg:rgba(148,114,236,.24);--mm-slice-hover-stroke:rgba(112,78,206,.80);--mm-slice-glow:rgba(132,96,224,.24);--mm-hub-bg:rgba(255,255,255,.98);--mm-hub-hover-bg:rgba(148,114,236,.20);--mm-hub-stroke:rgba(126,98,198,.42);--mm-fg:#1f1b33;--mm-muted:#5a42a6;--mm-icon:#4e359a;filter:drop-shadow(0 14px 28px rgba(42,32,82,.16));}
#agy-maomao-context-menu[data-agy-maomao-radial="1"][data-surface="glass-dark"]{--mm-slice-bg:rgba(26,20,48,.56);--mm-slice-stroke:rgba(222,198,255,.36);--mm-slice-hover-bg:rgba(148,110,238,.58);--mm-slice-hover-stroke:rgba(244,230,255,.94);--mm-slice-glow:rgba(188,150,255,.48);--mm-hub-bg:rgba(20,15,38,.72);--mm-hub-hover-bg:rgba(136,98,224,.52);--mm-hub-stroke:rgba(226,204,255,.50);--mm-fg:#faf6ff;--mm-muted:#dfd0ff;--mm-icon:#eee4ff;--mm-ring-bg:rgba(22,17,42,.34);--mm-ring-border:rgba(226,204,255,.30);--mm-ring-inset:rgba(255,255,255,.18);filter:drop-shadow(0 18px 38px rgba(6,4,20,.44));}
#agy-maomao-context-menu[data-agy-maomao-radial="1"][data-surface="glass-light"]{--mm-slice-bg:rgba(252,250,255,.66);--mm-slice-stroke:rgba(132,104,206,.30);--mm-slice-hover-bg:rgba(154,122,238,.32);--mm-slice-hover-stroke:rgba(114,80,210,.82);--mm-slice-glow:rgba(140,106,226,.26);--mm-hub-bg:rgba(255,253,255,.78);--mm-hub-hover-bg:rgba(154,122,238,.24);--mm-hub-stroke:rgba(134,104,206,.44);--mm-fg:#1f1b33;--mm-muted:#4e3796;--mm-icon:#432e8a;--mm-ring-bg:rgba(252,249,255,.42);--mm-ring-border:rgba(138,110,212,.28);--mm-ring-inset:rgba(255,255,255,.76);filter:drop-shadow(0 16px 32px rgba(48,34,92,.15));}
#agy-maomao-context-menu[data-agy-maomao-radial="1"][data-theme-style="official"][data-surface="dark"],#agy-maomao-context-menu[data-agy-maomao-radial="1"][data-theme-style="official"][data-surface="glass-dark"]{--mm-slice-stroke:rgba(255,255,255,.20);--mm-slice-hover-bg:rgba(99,102,241,.46);--mm-slice-hover-stroke:rgba(165,180,252,.82);--mm-slice-glow:rgba(99,102,241,.38);--mm-hub-stroke:rgba(255,255,255,.28);--mm-fg:#f8fafc;--mm-muted:#cbd5e1;--mm-icon:#e2e8f0;}
#agy-maomao-context-menu[data-agy-maomao-radial="1"][data-theme-style="official"][data-surface="light"],#agy-maomao-context-menu[data-agy-maomao-radial="1"][data-theme-style="official"][data-surface="glass-light"]{--mm-slice-stroke:rgba(15,23,42,.16);--mm-slice-hover-bg:rgba(99,102,241,.18);--mm-slice-hover-stroke:rgba(79,70,229,.62);--mm-slice-glow:rgba(79,70,229,.22);--mm-hub-stroke:rgba(15,23,42,.22);--mm-fg:#0f172a;--mm-muted:#475569;--mm-icon:#334155;}
.agy-mm-radial-glass-ring{display:none;position:absolute;left:14px;top:14px;width:228px;height:228px;border-radius:50%;pointer-events:none;background:var(--mm-ring-bg);border:1px solid var(--mm-ring-border);box-shadow:inset 0 1px 0 var(--mm-ring-inset);-webkit-backdrop-filter:blur(18px) saturate(155%);backdrop-filter:blur(18px) saturate(155%);box-sizing:border-box;}
#agy-maomao-context-menu[data-agy-maomao-radial="1"][data-surface="glass-dark"] .agy-mm-radial-glass-ring,#agy-maomao-context-menu[data-agy-maomao-radial="1"][data-surface="glass-light"] .agy-mm-radial-glass-ring{display:block;}
.agy-mm-radial-svg{position:relative;z-index:1;width:256px;height:256px;overflow:visible;display:block;background:transparent !important;}
.agy-mm-pie-slice{pointer-events:auto;cursor:pointer;transform:translate(0,0) scale(1);transition:transform 150ms cubic-bezier(.22,1,.36,1),filter 150ms ease;}
.agy-mm-pie-slice:hover,.agy-mm-pie-slice[data-active="1"]{transform:translate(var(--mm-tx,0px),var(--mm-ty,0px)) scale(1.03);filter:drop-shadow(0 0 10px var(--mm-slice-glow));}
.agy-mm-pie-path{fill:var(--mm-slice-bg);stroke:var(--mm-slice-stroke);stroke-width:1.25;transition:fill 140ms ease,stroke 140ms ease;}
.agy-mm-pie-slice:hover .agy-mm-pie-path,.agy-mm-pie-slice[data-active="1"] .agy-mm-pie-path{fill:var(--mm-slice-hover-bg);stroke:var(--mm-slice-hover-stroke);stroke-width:1.6;}
.agy-mm-pie-icon{fill:none;stroke:var(--mm-icon);stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round;pointer-events:none;}
.agy-mm-pie-label,.agy-mm-pie-hub-title{fill:var(--mm-fg);font-size:11px;font-weight:600;text-anchor:middle;dominant-baseline:central;pointer-events:none;}
.agy-mm-pie-cmd,.agy-mm-pie-hub-sub{fill:var(--mm-muted);font-size:9.2px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;text-anchor:middle;dominant-baseline:central;pointer-events:none;}
.agy-mm-pie-hub{pointer-events:auto;cursor:pointer;}
.agy-mm-pie-hub-circle{fill:var(--mm-hub-bg);stroke:var(--mm-hub-stroke);stroke-width:1.4;transition:fill 140ms ease,stroke 140ms ease;}
.agy-mm-pie-hub:hover .agy-mm-pie-hub-circle{fill:var(--mm-hub-hover-bg);stroke:var(--mm-slice-hover-stroke);}
@media (prefers-reduced-motion:reduce){#agy-maomao-context-menu[data-agy-maomao-radial="1"]{animation:none;}.agy-mm-pie-slice,.agy-mm-pie-path,.agy-mm-pie-hub-circle{transition:none;}}
.agy-mm-diff-btn{display:inline-flex;align-items:center;height:20px;margin-left:6px;padding:0 7px;border-radius:9999px;border:1px solid var(--mm-wb-btnb);background:var(--mm-wb-btn);color:var(--mm-wb-btnf);font-size:10.5px;font-weight:600;cursor:pointer;vertical-align:middle;}
.agy-mm-diff-btn:hover{background:var(--mm-wb-btnh);}
.agy-mm-diff-panel{margin:6px 0 8px;border-radius:11px;border:1px solid var(--mm-wb-bd);background:var(--mm-wb-bg);color:var(--mm-wb-fg);box-shadow:var(--mm-wb-sh);overflow:hidden;font-size:11.5px;}
.agy-mm-diff-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px;border-bottom:1px solid var(--mm-wb-div);background:var(--mm-wb-sub);}
.agy-mm-diff-body{max-height:260px;overflow:auto;padding:6px 0;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;line-height:1.45;white-space:pre;}
.agy-mm-diff-line{padding:0 10px;}
.agy-mm-diff-add{background:var(--mm-wb-abg);color:var(--mm-wb-afg);}
.agy-mm-diff-del{background:var(--mm-wb-dbg);color:var(--mm-wb-dfg);}
.agy-mm-diff-hunk{background:var(--mm-wb-hbg);color:var(--mm-wb-hfg);}
.agy-mm-search-panel{margin-top:8px;padding:8px 10px;border-top:1px solid var(--mm-wb-div);background:var(--mm-wb-bg);color:var(--mm-wb-fg);font-size:12px;}
.agy-mm-search-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;}
.agy-mm-search-tabs{display:inline-flex;gap:4px;}
.agy-mm-search-tab{height:22px;padding:0 8px;border-radius:9999px;border:1px solid var(--mm-wb-bd);background:transparent;color:var(--mm-wb-mu);font-size:11px;cursor:pointer;}
.agy-mm-search-tab[data-active="1"]{background:var(--mm-wb-hv);border-color:var(--mm-wb-btnb);color:var(--mm-wb-fg);}
.agy-mm-search-list{display:flex;flex-direction:column;gap:4px;max-height:220px;overflow-y:auto;}
.agy-mm-search-row{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:8px;background:var(--mm-wb-row);cursor:pointer;}
.agy-mm-search-row:hover{background:var(--mm-wb-hv);}
.agy-mm-search-mark{background:var(--mm-wb-mbg);color:var(--mm-wb-mfg);border-radius:3px;padding:0 2px;}
[data-agy-maomao-thought-hidden="1"]{display:none !important;}
.agy-mm-thought-box{margin-top:6px;padding:8px 10px;border-radius:10px;border:1px solid var(--mm-wb-bd);background:var(--mm-wb-bg);color:var(--mm-wb-fg);font-size:12.5px;line-height:1.5;}
.agy-mm-thought-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;font-size:11px;color:var(--mm-wb-mu);}
.agy-mm-thought-actions{display:inline-flex;gap:6px;}
.agy-mm-thought-btn{height:20px;padding:0 7px;border-radius:6px;border:1px solid var(--mm-wb-btnb);background:var(--mm-wb-btn);color:var(--mm-wb-btnf);font-size:10.5px;cursor:pointer;}
.agy-mm-thought-body{white-space:pre-wrap;word-break:break-word;}
.agy-mm-search-list,.agy-mm-diff-body{scrollbar-width:thin;scrollbar-color:var(--mm-wb-st,rgba(196,181,253,.14)) transparent;}
.agy-mm-search-list:hover,.agy-mm-diff-body:hover{scrollbar-color:var(--mm-wb-sth,rgba(196,181,253,.38)) transparent;}
:is(.agy-mm-search-list,.agy-mm-diff-body)::-webkit-scrollbar{width:5px;height:5px;background:transparent;}
:is(.agy-mm-search-list,.agy-mm-diff-body)::-webkit-scrollbar-button{display:none !important;width:0;height:0;}
:is(.agy-mm-search-list,.agy-mm-diff-body)::-webkit-scrollbar-track,:is(.agy-mm-search-list,.agy-mm-diff-body)::-webkit-scrollbar-corner{background:transparent !important;border:0;}
:is(.agy-mm-search-list,.agy-mm-diff-body)::-webkit-scrollbar-thumb{border-radius:9999px;background:var(--mm-wb-st,rgba(196,181,253,.14));border:0;}
:is(.agy-mm-search-list,.agy-mm-diff-body):hover::-webkit-scrollbar-thumb{background:var(--mm-wb-sth,rgba(196,181,253,.38));}
.agy-mm-toast{position:fixed;right:18px;bottom:18px;z-index:99998;padding:7px 12px;border-radius:10px;border:1px solid var(--mm-wb-bd);background:var(--mm-wb-bg);color:var(--mm-wb-fg);font-size:12px;box-shadow:var(--mm-wb-sh);pointer-events:none;}
`;
  (document.head?.appendChild || document.head?.append)?.call(document.head, styleEl);

  function showToast(msg) {
    if (destroyed || !document.body) return;
    if (!toastEl || toastEl.isConnected === false) {
      toastEl = mk("div", { className: "agy-mm-toast", "data-agy-maomao-ui": "workbench" });
      (document.body.appendChild || document.body.append).call(document.body, toastEl);
    }
    toastEl.textContent = String(msg || "");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastTimer = null; try { toastEl?.remove(); } catch {} toastEl = null; }, 1800);
  }

  function apiUrl(pathname, q) {
    if (!state.sidecarBaseUrl) return "";
    const qs = [];
    if (state.sidecarToken) qs.push("token=" + encodeURIComponent(state.sidecarToken));
    if (q) for (const k of Object.keys(q)) if (q[k] != null && q[k] !== "") qs.push(encodeURIComponent(k) + "=" + encodeURIComponent(String(q[k])));
    return state.sidecarBaseUrl + pathname + (qs.length ? "?" + qs.join("&") : "");
  }
  const apiHeaders = (json) => ({ ...(json ? { "Content-Type": "application/json" } : {}), ...(state.sidecarToken ? { "X-Maomao-Token": state.sidecarToken } : {}) });
  async function copyToClipboard(text) {
    const val = String(text || "");
    if (!val) return false;
    try { if (typeof navigator?.clipboard?.writeText === "function") { await navigator.clipboard.writeText(val); return true; } } catch {}
    return false;
  }

  const SIDE_PANEL_SEL = '[data-side-panel-focus-scope="true"], [data-testid="side-question-panel"]';
  const isInSidePanel = (el) => Boolean(el?.closest?.(SIDE_PANEL_SEL));

  function findComposerInput() {
    if (typeof document.querySelectorAll !== "function") return null;
    const sels = ['[data-testid="agent-input-box"] [contenteditable="true"]', '[data-testid="agent-input-box"] textarea', '[data-lexical-editor="true"]', '.surface-composer [contenteditable="true"]', '[role="textbox"][contenteditable="true"]', "textarea"];
    for (let i = 0; i < sels.length; i++) {
      const list = document.querySelectorAll(sels[i]);
      for (let j = 0; j < list.length; j++) if (list[j]?.isConnected !== false && !isInSidePanel(list[j])) return list[j];
    }
    return null;
  }

  function dispatchComposerInputEvent(el, text) {
    if (!el || typeof el.dispatchEvent !== "function") return;
    let ev = null;
    try { if (typeof InputEvent === "function") ev = new InputEvent("input", { bubbles: true, inputType: "insertText", data: text }); } catch {}
    if (!ev) try { if (typeof Event === "function") ev = new Event("input", { bubbles: true }); } catch {}
    if (ev) try { el.dispatchEvent(ev); } catch {}
  }

  function insertIntoElement(input, text) {
    if (!input || !text) return false;
    try {
      input.focus?.();
      if (input.tagName === "TEXTAREA" || input.tagName === "INPUT") {
        const cur = typeof input.value === "string" ? input.value : "";
        const nextVal = cur ? cur + (cur.endsWith(" ") ? "" : " ") + text : text;
        let ok = false;
        try {
          const proto = input.tagName === "INPUT" ? (typeof HTMLInputElement !== "undefined" ? HTMLInputElement.prototype : null) : (typeof HTMLTextAreaElement !== "undefined" ? HTMLTextAreaElement.prototype : null);
          const desc = proto ? Object.getOwnPropertyDescriptor(proto, "value") : null;
          if (desc?.set) { desc.set.call(input, nextVal); ok = true; }
        } catch {}
        if (!ok) input.value = nextVal;
        dispatchComposerInputEvent(input, text);
        return true;
      }
      try {
        const sel = window.getSelection?.();
        if (sel?.removeAllRanges && document.createRange) {
          const r = document.createRange(); r.selectNodeContents(input); r.collapse(false);
          sel.removeAllRanges(); sel.addRange(r);
        }
      } catch {}
      if (typeof document.execCommand === "function") { try { if (document.execCommand("insertText", false, text) === true) return true; } catch {} }
      const cur = typeof input.textContent === "string" ? input.textContent : "";
      input.textContent = cur ? cur + (cur.endsWith(" ") ? "" : " ") + text : text;
      dispatchComposerInputEvent(input, text);
      return true;
    } catch { return false; }
  }
  const insertIntoComposer = (text) => { const inp = findComposerInput(); return inp ? insertIntoElement(inp, text) : false; };

  function triggerBtwAction(selectedText) {
    const cleanSel = String(selectedText || "").replace(/\r\n?/g, "\n").trim().slice(0, 1200);
    if (cleanSel) {
      const selBtn = document.querySelector?.('[data-testid="selection-btw-button"]');
      if (selBtn?.click) { try { selBtn.click(); showToast("已打开侧边提问 /btw"); return { ok: true, mode: "native-selection-btw" }; } catch {} }
    }
    const sideInput = document.querySelector?.('[data-testid="side-question-panel"] [contenteditable="true"], [data-testid="side-question-panel"] textarea, [data-side-panel-focus-scope="true"] [contenteditable="true"]');
    if (sideInput && sideInput.isConnected !== false) {
      if (cleanSel) insertIntoElement(sideInput, cleanSel + " "); else sideInput.focus?.();
      showToast("已聚焦侧边提问面板");
      return { ok: true, mode: "native-side-panel" };
    }
    const openBtn = document.querySelector?.('[data-testid="new-side-question-button"], [data-testid="open-side-question"], [data-testid="side-question-trigger"]');
    if (openBtn?.click) {
      try {
        openBtn.click();
        if (cleanSel) setTimeout(() => {
          if (destroyed) return;
          const ns = document.querySelector?.('[data-testid="side-question-panel"] [contenteditable="true"], [data-side-panel-focus-scope="true"] [contenteditable="true"]');
          if (ns) insertIntoElement(ns, cleanSel + " ");
        }, 60);
        showToast("已打开侧边提问面板");
        return { ok: true, mode: "native-open-button" };
      } catch {}
    }
    const filled = insertIntoComposer(cleanSel ? "/btw " + cleanSel + " " : "/btw ");
    showToast(filled ? "已填入 /btw 侧边提问" : "未找到输入框");
    return { ok: filled, mode: "composer-fallback" };
  }

  function findScrollContainer(el) {
    let cur = el?.parentElement;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      try {
        const ov = typeof getComputedStyle === "function" ? getComputedStyle(cur).overflowY : "";
        if ((ov === "auto" || ov === "scroll") && cur.scrollHeight > cur.clientHeight) return cur;
      } catch {}
      if (typeof cur.scrollTop === "number" && cur.scrollHeight > cur.clientHeight) return cur;
      cur = cur.parentElement;
    }
    return document.scrollingElement || document.documentElement || document.body;
  }

  function extractLocalFilePath(el) {
    if (!el || el.nodeType !== 1) return "";
    const attrs = ["data-file-path", "data-path", "data-uri", "href", "title"];
    for (let i = 0; i < attrs.length; i++) {
      const raw = el.getAttribute?.(attrs[i]);
      if (!raw) continue;
      if (raw.startsWith("file:///")) {
        let p = raw.slice(8); try { p = decodeURIComponent(p); } catch {}
        return /^[a-zA-Z]:\//.test(p) ? p.replace(/\//g, "\\") : "/" + p;
      }
      if (raw.startsWith("file://")) { let p = raw.slice(7); try { p = decodeURIComponent(p); } catch {} return p; }
      if (/^[a-zA-Z]:[\\/]/.test(raw) || /^\/(?:Users|home|var|tmp|opt|etc|mnt|srv)\//.test(raw)) return raw.trim();
    }
    const txt = String(el.textContent || "").trim();
    if (txt.length >= 4 && txt.length <= 260 && (/^[a-zA-Z]:[\\/][^\r\n]+$/.test(txt) || /^\/(?:Users|home|var|tmp|opt|etc|mnt|srv)\/[^\r\n]+$/.test(txt))) return txt;
    return "";
  }

  // ---- 1. Code Fold (WeakMap fast-skip + detached node pruning!) ----
  const codeFoldTracked = new Set();
  const shortPreLenCache = new WeakMap();

  function countLinesFast(str) {
    let end = str.length;
    while (end > 0 && (str.charCodeAt(end - 1) === 10 || str.charCodeAt(end - 1) === 13)) end--;
    if (end === 0) return 0;
    let lines = 1;
    for (let i = 0; i < end; i++) if (str.charCodeAt(i) === 10) lines++;
    return lines;
  }

  function scanCodeFold() {
    if (!state.workbench.codeFold || destroyed || typeof document.querySelectorAll !== "function") return;
    const pres = document.querySelectorAll("pre");
    if (!pres.length) return;
    const streaming = Boolean(document.querySelector?.('[data-testid*="stop"], [data-testid*="cancel-generation"]'));
    let lastResp = null;
    if (streaming) {
      const responses = document.querySelectorAll('[data-testid="agent-response"]');
      if (responses?.length) lastResp = responses[responses.length - 1];
    }
    for (let i = 0; i < pres.length; i++) {
      const pre = pres[i];
      if (!pre || pre.isConnected === false || pre.getAttribute?.("data-agy-maomao-ui")) continue;
      if (pre.getAttribute?.("data-agy-maomao-foldable") === "1") continue;
      if (pre.closest?.(".monaco-editor, .agy-mm-diff-panel, [data-agy-maomao-ui]")) continue;
      if (lastResp?.contains?.(pre)) continue;

      const raw = String((pre.querySelector?.("code") || pre).textContent || "");
      if (shortPreLenCache.get(pre) === raw.length) continue;
      const lines = countLinesFast(raw);
      if (lines < CODE_FOLD_THRESHOLD) { shortPreLenCache.set(pre, raw.length); continue; }
      shortPreLenCache.delete(pre);

      pre.setAttribute("data-agy-maomao-foldable", "1");
      pre.setAttribute("data-agy-maomao-lines", String(lines));
      const bar = mk("div", { className: "agy-mm-code-fold-bar", "data-agy-maomao-ui": "workbench", "data-agy-maomao-code-fold-bar": "1" });
      const btn = mk("button", { type: "button", className: "agy-mm-code-fold-btn", "data-agy-maomao-code-fold-btn": "1", "aria-expanded": "true" }, `折叠 (${lines} 行)`);
      btn.addEventListener("click", (ev) => {
        ev?.preventDefault?.(); ev?.stopPropagation?.();
        const isFolded = pre.getAttribute("data-agy-maomao-folded") === "1";
        const scroller = findScrollContainer(pre);
        const beforeRect = pre.getBoundingClientRect?.() || null;
        if (isFolded) {
          pre.removeAttribute("data-agy-maomao-folded");
          btn.setAttribute("aria-expanded", "true");
          btn.textContent = `折叠 (${lines} 行)`;
        } else {
          pre.setAttribute("data-agy-maomao-folded", "1");
          btn.setAttribute("aria-expanded", "false");
          btn.textContent = `展开 (${lines} 行)`;
          if (scroller && typeof scroller.scrollTop === "number" && beforeRect && beforeRect.top < 0) {
            const afterRect = pre.getBoundingClientRect?.();
            const delta = Math.max(0, beforeRect.height - (afterRect ? afterRect.height : Math.min(220, beforeRect.height)));
            scroller.scrollTop = Math.max(0, scroller.scrollTop - Math.min(delta, Math.abs(beforeRect.top) + 24));
          }
        }
      });
      bar.appendChild(btn);
      if (typeof pre.prepend === "function") pre.prepend(bar);
      else if (typeof pre.insertBefore === "function") pre.insertBefore(bar, pre.firstChild || null);
      else pre.appendChild?.(bar);
      codeFoldTracked.add({ pre, bar });
    }
  }

  function cleanupCodeFold() {
    for (const item of codeFoldTracked) {
      try { item.bar.remove(); } catch {}
      try { item.pre.removeAttribute("data-agy-maomao-foldable"); item.pre.removeAttribute("data-agy-maomao-folded"); item.pre.removeAttribute("data-agy-maomao-lines"); } catch {}
    }
    codeFoldTracked.clear();
  }

  function purgeLegacyOutlineNodes() {
    if (typeof document.querySelectorAll !== "function") return;
    try {
      for (const n of document.querySelectorAll("#agy-maomao-outline-rail, #agy-maomao-outline-pop")) try { n.remove(); } catch {}
      for (const n of document.querySelectorAll("[data-agy-maomao-turn-pulse]")) try { n.removeAttribute("data-agy-maomao-turn-pulse"); } catch {}
    } catch {}
  }

  // ---- 2. Context Menu (Radial Pie Ring + File Menu; dismiss listeners bound ONLY while open!) ----
  const RADIAL_EXCLUDED_SEL = '[data-testid="agent-input-box"],[contenteditable="true"],[contenteditable=""],input,textarea,select,[role="textbox"],.monaco-editor,.cm-editor,.xterm,.integrated-terminal,pre,code,a[href],button,[role="button"],aside,[role="navigation"],[data-testid="conversation-row-sidebar"],[data-testid="side-question-panel"],[data-side-panel-focus-scope="true"],[role="dialog"],[role="menu"],[data-popover-popup],img,video,audio,canvas,iframe,[data-agy-maomao-ui]';

  let ctxMenuEl = null, ctxMenuCenter = null, ctxLeaveTimer = null, ctxMenuHandler = null;
  let ctxDismissBound = false;
  let currentSurface = "dark", themeObserver = null, colorSchemeMql = null, colorSchemeHandler = null;

  function detectHostDark() {
    try {
      const h = document.documentElement, b = document.body;
      const ht = h?.getAttribute?.("data-theme") || "", bt = b?.getAttribute?.("data-theme") || "";
      const cls = String(h?.className || "") + " " + String(b?.className || "");
      if (ht === "light" || bt === "light" || /\blight\b|\blight-theme\b/i.test(cls)) return false;
      if (ht === "dark" || bt === "dark" || /\bdark\b|\bdark-theme\b/i.test(cls)) return true;
      if (typeof window.matchMedia === "function") {
        if (window.matchMedia("(prefers-color-scheme: light)").matches) return false;
        if (window.matchMedia("(prefers-color-scheme: dark)").matches) return true;
      }
    } catch {}
    return true;
  }
  function detectIsGlass() {
    try {
      const h = document.documentElement;
      return Boolean(h?.classList?.contains?.("agy-dream-active-v2") || /\bagy-dream-active-v2\b/.test(String(h?.className || "")) || document.getElementById?.("agy-dream-wallpaper-v2") || document.querySelector?.("#agy-dream-wallpaper-v2"));
    } catch { return false; }
  }
  function detectRadialTheme() {
    let style = state.themeStyle;
    if (!style) {
      const attr = document.querySelector?.("[data-agy-theme-style]")?.getAttribute?.("data-agy-theme-style") || "";
      if (attr === "official" || attr === "star-neko") style = attr;
    }
    const isDark = detectHostDark(), isGlass = detectIsGlass();
    return { themeStyle: style === "official" ? "official" : "star-neko", themeMode: isDark ? "dark" : "light", isDark, isGlass, surface: isGlass ? (isDark ? "glass-dark" : "glass-light") : (isDark ? "dark" : "light") };
  }

  function syncSurfaceTheme() {
    if (destroyed || !document.documentElement) return detectRadialTheme();
    const theme = detectRadialTheme();
    currentSurface = theme.surface;
    try { if (document.documentElement.getAttribute("data-agy-maomao-wb-surface") !== theme.surface) document.documentElement.setAttribute("data-agy-maomao-wb-surface", theme.surface); } catch {}
    if (ctxMenuEl?.isConnected !== false && ctxMenuEl) {
      try { ctxMenuEl.setAttribute("data-surface", theme.surface); ctxMenuEl.setAttribute("data-theme-style", theme.themeStyle); ctxMenuEl.setAttribute("data-theme-mode", theme.themeMode); } catch {}
    }
    return theme;
  }

  function startSurfaceObserver() {
    if (destroyed) return;
    if (!themeObserver && typeof MutationObserver === "function" && document.documentElement) {
      themeObserver = new MutationObserver(() => { if (!destroyed) syncSurfaceTheme(); });
      try {
        themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
        if (document.body) themeObserver.observe(document.body, { attributes: true, attributeFilter: ["class", "data-theme"] });
      } catch { themeObserver = null; }
    }
    if (!colorSchemeMql && typeof window.matchMedia === "function") {
      try {
        colorSchemeMql = window.matchMedia("(prefers-color-scheme: dark)");
        if (colorSchemeMql?.addEventListener) {
          colorSchemeHandler = () => { if (!destroyed) syncSurfaceTheme(); };
          colorSchemeMql.addEventListener("change", colorSchemeHandler);
        }
      } catch { colorSchemeMql = null; }
    }
  }
  function stopSurfaceObserver() {
    try { themeObserver?.disconnect(); } catch {} themeObserver = null;
    try { if (colorSchemeMql && colorSchemeHandler) colorSchemeMql.removeEventListener("change", colorSchemeHandler); } catch {}
    colorSchemeMql = null; colorSchemeHandler = null;
  }

  function buildAnnularSectorPath(sDeg, eDeg, rIn, rOut, gap) {
    const a0 = ((sDeg + gap) * Math.PI) / 180, a1 = ((eDeg - gap) * Math.PI) / 180;
    const f = (r, a) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
    const lg = eDeg - sDeg - gap * 2 > 180 ? 1 : 0;
    return `M ${f(rOut, a0)} A ${rOut} ${rOut} 0 ${lg} 1 ${f(rOut, a1)} L ${f(rIn, a1)} A ${rIn} ${rIn} 0 ${lg} 0 ${f(rIn, a0)} Z`;
  }

  const onCtxDismissDown = (ev) => { if (ctxMenuEl && !(ev?.target && ctxMenuEl.contains?.(ev.target))) closeContextMenu(); };
  const onCtxDismissKey = (ev) => { if (ev?.key === "Escape") closeContextMenu(); };
  const onCtxDismissAny = () => { if (ctxMenuEl) closeContextMenu(); };
  const onCtxPointerMove = (ev) => {
    if (!ctxMenuEl || !ctxMenuCenter || !ev || ctxMenuEl.getAttribute("data-agy-maomao-menu-kind") !== "radial") return;
    const dist = Math.hypot((Number(ev.clientX) || 0) - ctxMenuCenter.cx, (Number(ev.clientY) || 0) - ctxMenuCenter.cy);
    if (dist > RADIAL_DISMISS_R) {
      if (!ctxLeaveTimer) ctxLeaveTimer = setTimeout(() => { ctxLeaveTimer = null; closeContextMenu(); }, 260);
    } else if (ctxLeaveTimer) { clearTimeout(ctxLeaveTimer); ctxLeaveTimer = null; }
  };

  function bindMenuDismissListeners() {
    if (ctxDismissBound) return;
    ctxDismissBound = true;
    document.addEventListener?.("pointerdown", onCtxDismissDown, true);
    document.addEventListener?.("keydown", onCtxDismissKey, true);
    document.addEventListener?.("scroll", onCtxDismissAny, true);
    document.addEventListener?.("pointermove", onCtxPointerMove, true);
    window.addEventListener?.("blur", onCtxDismissAny);
  }
  function unbindMenuDismissListeners() {
    if (!ctxDismissBound) return;
    ctxDismissBound = false;
    document.removeEventListener?.("pointerdown", onCtxDismissDown, true);
    document.removeEventListener?.("keydown", onCtxDismissKey, true);
    document.removeEventListener?.("scroll", onCtxDismissAny, true);
    document.removeEventListener?.("pointermove", onCtxPointerMove, true);
    window.removeEventListener?.("blur", onCtxDismissAny);
  }

  function closeContextMenu() {
    if (ctxLeaveTimer) { clearTimeout(ctxLeaveTimer); ctxLeaveTimer = null; }
    ctxMenuCenter = null;
    if (ctxMenuEl) { try { ctxMenuEl.remove(); } catch {} ctxMenuEl = null; }
    unbindMenuDismissListeners();
  }

  async function triggerFileReveal(filePath) {
    const url = apiUrl("/api/maomao/file-action");
    if (!url || typeof fetch !== "function") { showToast("未连接本地服务，无法定位文件"); return; }
    try {
      const res = await fetch(url, { method: "POST", headers: apiHeaders(true), body: JSON.stringify({ action: "reveal", path: filePath }) });
      showToast(res?.ok ? "已在资源管理器中定位" : "定位文件失败");
    } catch { showToast("定位文件请求失败"); }
  }

  function openFileContextMenu(x, y, title, items) {
    closeContextMenu();
    if (!document.body || destroyed) return;
    const theme = syncSurfaceTheme();
    const menu = mk("div", { id: "agy-maomao-context-menu", className: "agy-mm-ctx-menu", role: "menu", "data-agy-maomao-ui": "workbench", "data-agy-maomao-menu-kind": "file", "data-surface": theme.surface, "data-theme-style": theme.themeStyle, "data-theme-mode": theme.themeMode });
    if (title) menu.appendChild(mk("div", { className: "agy-mm-ctx-title" }, title));
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const btn = mk("button", { type: "button", className: "agy-mm-ctx-btn", role: "menuitem", ...(it.id ? { "data-agy-maomao-ctx-action": it.id } : {}) });
      btn.appendChild(mk("span", null, it.label));
      if (it.tag) btn.appendChild(mk("span", { className: "agy-mm-ctx-tag" }, it.tag));
      btn.addEventListener("click", (ev) => { ev?.preventDefault?.(); ev?.stopPropagation?.(); closeContextMenu(); try { it.onClick(); } catch {} });
      menu.appendChild(btn);
    }
    const vw = Number(window.innerWidth) || 1280, vh = Number(window.innerHeight) || 720;
    menu.style.left = Math.round(Math.max(8, Math.min(vw - 240, Number(x) || 24))) + "px";
    menu.style.top = Math.round(Math.max(8, Math.min(vh - 220, Number(y) || 24))) + "px";
    document.body.appendChild(menu);
    ctxMenuEl = menu;
    bindMenuDismissListeners();
  }

  function openRadialPieMenu(x, y, selectedText) {
    closeContextMenu();
    if (!document.body || destroyed) return;
    const cleanSel = String(selectedText || "").replace(/\r\n?/g, "\n").trim().slice(0, 1200);
    const theme = syncSurfaceTheme();
    const vw = Number(window.innerWidth) || 1280, vh = Number(window.innerHeight) || 720;
    const minX = RADIAL_HALF + RADIAL_PAD, maxX = Math.max(minX, vw - RADIAL_HALF - RADIAL_PAD);
    const minY = RADIAL_HALF + RADIAL_PAD, maxY = Math.max(minY, vh - RADIAL_HALF - RADIAL_PAD);
    const cx = Math.round(Math.max(minX, Math.min(maxX, Number.isFinite(Number(x)) ? Number(x) : vw / 2)));
    const cy = Math.round(Math.max(minY, Math.min(maxY, Number.isFinite(Number(y)) ? Number(y) : vh / 2)));

    const fillSlash = (cmd, name, allowSel) => () => {
      const ok = insertIntoComposer(allowSel && cleanSel ? `${cmd} ${cleanSel} ` : (allowSel ? `${cmd} ` : cmd));
      showToast(ok ? `已填入 ${cmd} ${name}` : "未找到输入框");
    };
    const slices = [
      { id: "slash-swarm", label: "Swarm 蜂群", cmd: "/swarm", icon: "M8 2.2L12.8 5v6L8 13.8 3.2 11V5zM8 6.2v3.6M6.2 8h3.6", onClick: fillSlash("/swarm", "蜂群协作", true) },
      { id: "slash-btw", label: "侧边提问", cmd: "/btw", icon: "M2.5 3.5h11v7.5H6.5L3.5 13.5V11h-1zM9.5 3.5v7.5", onClick: () => triggerBtwAction(cleanSel) },
      { id: "slash-compact", label: "压缩上下文", cmd: "/compact", icon: "M3 8h10M8 2v4M6 4.2L8 6.2l2-2M8 14v-4M6 11.8L8 9.8l2 2", onClick: fillSlash("/compact", "压缩上下文", false) },
      { id: "slash-plan", label: "规划模式", cmd: "/plan", icon: "M3 4.5h1.5M6.5 4.5h6.5M3 8h1.5M6.5 8h6.5M3 11.5h1.5M6.5 11.5h5", onClick: fillSlash("/plan", "规划模式", true) },
      { id: "slash-grill-me", label: "深度访谈", cmd: "/grill-me", icon: "M2.5 3.5h7.5v5.5H5.5l-2 2v-2h-1zM9.5 6.5h4v5.5h-1v1.8l-1.8-1.8H7.2v-1", onClick: fillSlash("/grill-me", "深度访谈", true) },
      { id: "slash-learn", label: "经验沉淀", cmd: "/learn", icon: "M8 2l1.6 4.4L14 8l-4.4 1.6L8 14l-1.6-4.4L2 8l4.4-1.6z", onClick: fillSlash("/learn", "经验沉淀", true) },
    ];

    const host = mk("div", { id: "agy-maomao-context-menu", className: "agy-mm-radial-menu", role: "menu", "aria-label": "喵言分块圆环快捷轮盘", "data-agy-maomao-ui": "workbench", "data-agy-maomao-radial": "1", "data-agy-maomao-menu-kind": "radial", "data-surface": theme.surface, "data-theme-style": theme.themeStyle, "data-theme-mode": theme.themeMode, "data-clamped-x": cx, "data-clamped-y": cy });
    host.style.left = (cx - RADIAL_HALF) + "px";
    host.style.top = (cy - RADIAL_HALF) + "px";
    const boxOverrides = [["background", "transparent"], ["background-image", "none"], ["border", "0"], ["box-shadow", "none"], ["backdrop-filter", "none"], ["-webkit-backdrop-filter", "none"], ["border-radius", "50%"], ["padding", "0"]];
    if (typeof host.style.setProperty === "function") for (const [k, v] of boxOverrides) host.style.setProperty(k, v, "important");
    else Object.assign(host.style, { background: "transparent", backgroundImage: "none", border: "0", boxShadow: "none", backdropFilter: "none", webkitBackdropFilter: "none", borderRadius: "50%", padding: "0" });

    host.appendChild(mk("div", { className: "agy-mm-radial-glass-ring", "aria-hidden": "true" }));
    const svg = mk("svg", { class: "agy-mm-radial-svg", viewBox: "-128 -128 256 256", width: RADIAL_SIZE, height: RADIAL_SIZE }, undefined, true);
    const defTitle = cleanSel ? "复制选区" : "收起", defSub = cleanSel ? cleanSel.length + " 字" : "Shift 原生";
    const hub = mk("g", { class: "agy-mm-pie-hub", role: "menuitem", "data-agy-maomao-ctx-action": cleanSel ? "copy-selection" : "close-radial" }, undefined, true);
    hub.appendChild(mk("circle", { class: "agy-mm-pie-hub-circle", cx: 0, cy: 0, r: 38 }, undefined, true));
    const hubTitle = mk("text", { class: "agy-mm-pie-hub-title", x: 0, y: -5 }, defTitle, true);
    const hubSub = mk("text", { class: "agy-mm-pie-hub-sub", x: 0, y: 11 }, defSub, true);
    hub.appendChild(hubTitle); hub.appendChild(hubSub);
    hub.addEventListener("click", (ev) => { ev?.preventDefault?.(); ev?.stopPropagation?.(); closeContextMenu(); if (cleanSel) { copyToClipboard(cleanSel); showToast("已复制选中文本"); } });

    const stepDeg = 360 / slices.length, rMid = (RADIAL_INNER_R + RADIAL_OUTER_R) / 2;
    for (let i = 0; i < slices.length; i++) {
      const s = slices[i], sDeg = -120 + i * stepDeg, eDeg = sDeg + stepDeg, mRad = (((sDeg + eDeg) / 2) * Math.PI) / 180;
      const mx = rMid * Math.cos(mRad), my = rMid * Math.sin(mRad);
      const popX = (4.5 * Math.cos(mRad)).toFixed(2) + "px", popY = (4.5 * Math.sin(mRad)).toFixed(2) + "px";
      const g = mk("g", { class: "agy-mm-pie-slice", role: "menuitem", "data-agy-maomao-ctx-action": s.id, "data-slice-index": i, "data-cmd": s.cmd }, undefined, true);
      if (g.style?.setProperty) { g.style.setProperty("--mm-tx", popX); g.style.setProperty("--mm-ty", popY); } else if (g.style) { g.style["--mm-tx"] = popX; g.style["--mm-ty"] = popY; }
      g.appendChild(mk("path", { class: "agy-mm-pie-path", d: buildAnnularSectorPath(sDeg, eDeg, RADIAL_INNER_R, RADIAL_OUTER_R, 1.8) }, undefined, true));
      const iconW = mk("g", { transform: `translate(${(mx - 7.5).toFixed(1)},${(my - 19.5).toFixed(1)}) scale(0.94)` }, undefined, true);
      iconW.appendChild(mk("path", { class: "agy-mm-pie-icon", d: s.icon }, undefined, true));
      g.appendChild(iconW);
      g.appendChild(mk("text", { class: "agy-mm-pie-label", x: mx.toFixed(1), y: (my + 4.5).toFixed(1) }, s.label, true));
      g.appendChild(mk("text", { class: "agy-mm-pie-cmd", x: mx.toFixed(1), y: (my + 17.5).toFixed(1) }, s.cmd, true));
      g.addEventListener("pointerenter", () => { if (ctxLeaveTimer) { clearTimeout(ctxLeaveTimer); ctxLeaveTimer = null; } g.setAttribute("data-active", "1"); hubTitle.textContent = s.cmd; hubSub.textContent = s.label; });
      g.addEventListener("pointerleave", () => { g.removeAttribute("data-active"); hubTitle.textContent = defTitle; hubSub.textContent = defSub; });
      g.addEventListener("click", (ev) => { ev?.preventDefault?.(); ev?.stopPropagation?.(); closeContextMenu(); try { s.onClick(); } catch {} });
      svg.appendChild(g);
    }
    svg.appendChild(hub);
    host.appendChild(svg);
    document.body.appendChild(host);
    ctxMenuEl = host;
    ctxMenuCenter = { cx, cy };
    bindMenuDismissListeners();
  }

  function ensureContextMenu() {
    if (!state.workbench.contextMenu || destroyed || ctxMenuHandler || typeof document.addEventListener !== "function") return;
    ctxMenuHandler = (ev) => {
      if (!state.workbench.contextMenu || destroyed || !ev || ev.shiftKey) return;
      const target = ev.target;
      if (!target || target.nodeType !== 1 || target.closest?.("[data-agy-maomao-ui]")) return;
      const filePill = target.closest?.('[data-uri^="file://"], a[href^="file://"], [data-file-path], [data-testid*="file-chip"], [data-testid*="file-pill"], [data-testid*="changed-file"]');
      const detectedPath = extractLocalFilePath(filePill || target);
      if (detectedPath) {
        ev.preventDefault?.(); ev.stopPropagation?.();
        openFileContextMenu(ev.clientX, ev.clientY, detectedPath, [
          { id: "copy-path", label: "复制绝对路径", tag: "Copy", onClick: () => { copyToClipboard(detectedPath); showToast("已复制绝对路径"); } },
          { id: "reveal-file", label: "在资源管理器中定位", tag: "Explorer", onClick: () => triggerFileReveal(detectedPath) },
          { id: "mention-file", label: "填入 @引用", tag: "@file", onClick: () => insertIntoComposer("@" + detectedPath + " ") },
        ]);
        return;
      }
      if (target.closest?.(RADIAL_EXCLUDED_SEL)) return;
      if (!target.closest?.('[data-testid="conversation-view"], [data-testid="agent-response"], [data-testid="user-input-step"], [data-testid="user-message"]')) return;
      ev.preventDefault?.(); ev.stopPropagation?.();
      let selectedText = "";
      try { selectedText = String(window.getSelection?.() || "").trim().slice(0, 1200); } catch {}
      openRadialPieMenu(ev.clientX, ev.clientY, selectedText);
    };
    document.addEventListener("contextmenu", ctxMenuHandler, true);
  }

  function cleanupContextMenu() {
    closeContextMenu();
    if (ctxMenuHandler) { document.removeEventListener?.("contextmenu", ctxMenuHandler, true); ctxMenuHandler = null; }
  }

  // ---- 3. Inline Git Diff ----
  const diffCache = new Map(), diffInflight = new Map(), diffTracked = new Set();

  function getCachedDiff(p) {
    const rec = diffCache.get(p);
    if (!rec) return null;
    if (Date.now() - rec.at > DIFF_CACHE_TTL_MS) { diffCache.delete(p); return null; }
    return rec.data;
  }
  async function fetchGitDiff(filePath, force) {
    if (!force) { const c = getCachedDiff(filePath); if (c) return c; if (diffInflight.has(filePath)) return diffInflight.get(filePath); }
    const url = apiUrl("/api/maomao/git-diff", { path: filePath });
    if (!url || typeof fetch !== "function") return { ok: false, error: "未连接本地服务" };
    const p = (async () => {
      try {
        const res = await fetch(url, { method: "GET", headers: apiHeaders(false) });
        const json = await res.json();
        const data = json && typeof json === "object" ? json : { ok: false, error: "返回格式异常" };
        if (res?.ok) {
          if (diffCache.size >= DIFF_CACHE_MAX) diffCache.delete(diffCache.keys().next().value);
          diffCache.set(filePath, { at: Date.now(), data });
        }
        return data;
      } catch (err) { return { ok: false, error: err?.message || "加载 Diff 失败" }; }
      finally { diffInflight.delete(filePath); }
    })();
    diffInflight.set(filePath, p);
    return p;
  }

  function renderDiffPanel(filePath, data, onClose) {
    const panel = mk("div", { className: "agy-mm-diff-panel", "data-agy-maomao-ui": "workbench", "data-agy-maomao-diff-panel": "1" });
    const head = mk("div", { className: "agy-mm-diff-head" });
    const adds = Number(data?.additions) || 0, dels = Number(data?.deletions) || 0;
    head.appendChild(mk("span", null, filePath + (adds || dels ? `  (+${adds} / -${dels})` : "")));
    const closeBtn = mk("button", { type: "button", className: "agy-mm-thought-btn" }, "收起");
    closeBtn.addEventListener("click", () => { try { panel.remove(); } catch {} onClose?.(); });
    head.appendChild(closeBtn);
    panel.appendChild(head);

    const body = mk("div", { className: "agy-mm-diff-body" });
    const rawDiff = typeof data?.diff === "string" ? data.diff : "";
    if (!rawDiff) {
      body.appendChild(mk("div", { className: "agy-mm-diff-line" }, data?.error || data?.message || "暂无未提交的 Git 变更"));
    } else {
      const lines = rawDiff.split("\n");
      for (let i = 0; i < lines.length; i++) {
        const l = lines[i];
        const cls = l.startsWith("+") && !l.startsWith("+++") ? " agy-mm-diff-add" : l.startsWith("-") && !l.startsWith("---") ? " agy-mm-diff-del" : l.startsWith("@@") ? " agy-mm-diff-hunk" : "";
        body.appendChild(mk("div", { className: "agy-mm-diff-line" + cls }, l));
      }
    }
    panel.appendChild(body);
    return panel;
  }

  function scanInlineDiff() {
    if (!state.workbench.inlineDiff || destroyed || typeof document.querySelectorAll !== "function") return;
    const chips = document.querySelectorAll('[data-testid*="changed-file"], [data-testid*="file-change"], [data-testid*="modified-file"], [data-file-path], [data-testid="agent-response"] a[href^="file://"], [data-testid="agent-response"] [data-uri^="file://"]');
    for (let i = 0; i < chips.length; i++) {
      const chip = chips[i];
      if (!chip || chip.isConnected === false || chip.closest?.("[data-agy-maomao-ui]") || chip.getAttribute?.("data-agy-maomao-diff-bound") === "1") continue;
      const filePath = extractLocalFilePath(chip);
      if (!filePath) continue;
      chip.setAttribute("data-agy-maomao-diff-bound", "1");

      const btn = mk("button", { type: "button", className: "agy-mm-diff-btn", "data-agy-maomao-ui": "workbench", "data-agy-maomao-diff-btn": "1" }, "Diff");
      let hoverTimer = null;
      const itemRef = { chip, btn, panel: null };
      btn.addEventListener("pointerenter", () => { if (!hoverTimer && !getCachedDiff(filePath)) hoverTimer = setTimeout(() => { hoverTimer = null; fetchGitDiff(filePath, false); }, 180); });
      btn.addEventListener("pointerleave", () => { if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = null; } });
      btn.addEventListener("click", async (ev) => {
        ev?.preventDefault?.(); ev?.stopPropagation?.();
        if (itemRef.panel && itemRef.panel.isConnected !== false) { try { itemRef.panel.remove(); } catch {} itemRef.panel = null; btn.textContent = "Diff"; return; }
        btn.textContent = "加载中…";
        const data = await fetchGitDiff(filePath, false);
        if (destroyed || !state.workbench.inlineDiff) return;
        btn.textContent = "Diff ▾";
        itemRef.panel = renderDiffPanel(filePath, data, () => { itemRef.panel = null; btn.textContent = "Diff"; });
        if (btn.parentElement?.insertBefore) btn.parentElement.insertBefore(itemRef.panel, btn.nextSibling || null);
        else chip.parentElement?.appendChild?.(itemRef.panel);
      });
      if (chip.parentElement?.insertBefore) chip.parentElement.insertBefore(btn, chip.nextSibling || null);
      else chip.appendChild?.(btn);
      diffTracked.add(itemRef);
    }
  }

  function cleanupInlineDiff() {
    for (const it of diffTracked) { try { it.btn.remove(); } catch {} try { it.panel?.remove(); } catch {} try { it.chip.removeAttribute("data-agy-maomao-diff-bound"); } catch {} }
    diffTracked.clear(); diffCache.clear(); diffInflight.clear();
  }

  // ---- 4. Native Search Full-Text Enhancement (single combined selector!) ----
  const SEARCH_INPUT_SEL = 'input[placeholder="Search for conversations..."],input[placeholder="Search conversations..."],input[placeholder="搜索会话…"],input[placeholder="搜索会话"],input[data-agy-original-placeholder="Search for conversations..."],[data-testid="fast-pick-viewport"] input,[role="dialog"] input[type="search"]';
  let searchBoundInput = null, searchPanelEl = null, searchListEl = null, searchTabBtns = [];
  let searchScope = "all", searchDebounceTimer = null, searchAbortCtrl = null, searchInputListener = null;

  function renderHighlightedSnippet(container, text, query) {
    const raw = String(text || ""), q = String(query || "").trim();
    const idx = q ? raw.toLowerCase().indexOf(q.toLowerCase()) : -1;
    if (idx < 0) { container.textContent = raw; return; }
    if (idx > 0) container.appendChild(document.createTextNode(raw.slice(0, idx)));
    container.appendChild(mk("mark", { className: "agy-mm-search-mark" }, raw.slice(idx, idx + q.length)));
    if (idx + q.length < raw.length) container.appendChild(document.createTextNode(raw.slice(idx + q.length)));
  }

  async function executeFullTextSearch(query) {
    if (!searchListEl || destroyed || !state.workbench.fullTextSearch) return;
    const q = String(query || "").trim();
    while (searchListEl.firstChild) searchListEl.removeChild(searchListEl.firstChild);
    if (!q || (q.length < 2 && /^[\x00-\x7f]+$/.test(q))) { searchListEl.appendChild(mk("div", null, "输入关键词检索历史会话正文、代码块与命令…")); return; }
    if (searchAbortCtrl) { try { searchAbortCtrl.abort(); } catch {} searchAbortCtrl = null; }
    const url = apiUrl("/api/maomao/search", { q, scope: searchScope });
    if (!url || typeof fetch !== "function") { searchListEl.appendChild(mk("div", null, "全文检索需要本地服务在线")); return; }
    searchListEl.appendChild(mk("div", null, "正在检索历史对话…"));
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    searchAbortCtrl = ctrl;
    try {
      const res = await fetch(url, { method: "GET", headers: apiHeaders(false), signal: ctrl?.signal });
      const json = await res.json();
      if (destroyed || !searchListEl) return;
      while (searchListEl.firstChild) searchListEl.removeChild(searchListEl.firstChild);
      const results = Array.isArray(json?.results) ? json.results : Array.isArray(json) ? json : [];
      if (!results.length) { searchListEl.appendChild(mk("div", null, "未找到匹配的历史记录")); return; }
      const kindMap = { code: "代码", command: "命令", output: "输出", prompt: "提问", response: "回复" };
      for (let i = 0; i < Math.min(results.length, 20); i++) {
        const hit = results[i] || {};
        const row = mk("div", { className: "agy-mm-search-row", "data-agy-maomao-search-hit": i });
        const content = mk("div"); content.style.flex = "1"; content.style.minWidth = "0";
        const meta = mk("div", null, `${hit.title || hit.fallbackTitle || hit.conversationId || "历史会话"}${hit.turnNumber ? " #" + hit.turnNumber : ""} · ${kindMap[hit.kind] || "文本"}`);
        meta.style.fontWeight = "600"; meta.style.marginBottom = "2px";
        const snip = mk("div"); renderHighlightedSnippet(snip, hit.snippet || hit.text || "", q);
        content.appendChild(meta); content.appendChild(snip); row.appendChild(content);
        const copyBtn = mk("button", { type: "button", className: "agy-mm-thought-btn" }, "复制");
        copyBtn.addEventListener("click", (ev) => { ev?.stopPropagation?.(); copyToClipboard(hit.copyText || hit.snippet || hit.text || ""); showToast("已复制匹配内容"); });
        row.appendChild(copyBtn);
        row.addEventListener("click", () => {
          const cid = hit.conversationId;
          const link = cid ? document.querySelector?.(`a[href*="${cid.replace(/"/g, "")}"]`) : null;
          if (link?.click) { link.click(); return; }
          copyToClipboard(hit.copyText || hit.snippet || cid || ""); showToast("已复制会话匹配片段");
        });
        searchListEl.appendChild(row);
      }
    } catch (err) {
      if (err?.name === "AbortError" || !searchListEl) return;
      while (searchListEl.firstChild) searchListEl.removeChild(searchListEl.firstChild);
      searchListEl.appendChild(mk("div", null, "检索失败，请稍后重试"));
    }
  }

  function unmountSearchEnhancer() {
    if (searchDebounceTimer) { clearTimeout(searchDebounceTimer); searchDebounceTimer = null; }
    if (searchAbortCtrl) { try { searchAbortCtrl.abort(); } catch {} searchAbortCtrl = null; }
    if (searchBoundInput && searchInputListener) searchBoundInput.removeEventListener?.("input", searchInputListener);
    searchBoundInput = null; searchInputListener = null;
    try { searchPanelEl?.remove(); } catch {} searchPanelEl = null; searchListEl = null; searchTabBtns = [];
  }

  function scanFullTextSearch() {
    if (!state.workbench.fullTextSearch || destroyed) return;
    const input = document.querySelector?.(SEARCH_INPUT_SEL) || null;
    if (!input) { if (searchBoundInput) unmountSearchEnhancer(); return; }
    if (input === searchBoundInput && searchPanelEl?.isConnected !== false) return;
    unmountSearchEnhancer();
    const hostCard = input.closest?.('[role="dialog"]') || input.closest?.('[data-testid="fast-pick-viewport"]') || input.parentElement;
    if (!hostCard) return;

    const panel = mk("div", { className: "agy-mm-search-panel", "data-agy-maomao-ui": "workbench", "data-agy-maomao-search-panel": "1" });
    const head = mk("div", { className: "agy-mm-search-head" });
    head.appendChild(mk("span", null, "历史全文检索"));
    const tabs = mk("div", { className: "agy-mm-search-tabs" });
    searchTabBtns = [];
    for (const [id, text] of [["all", "全部"], ["text", "正文"], ["code", "代码与命令"]]) {
      const tb = mk("button", { type: "button", className: "agy-mm-search-tab", "data-scope": id, "data-active": searchScope === id ? "1" : "0" }, text);
      tb.addEventListener("click", () => {
        searchScope = id;
        for (let j = 0; j < searchTabBtns.length; j++) searchTabBtns[j].setAttribute("data-active", searchTabBtns[j].getAttribute("data-scope") === searchScope ? "1" : "0");
        executeFullTextSearch(input.value || "");
      });
      tabs.appendChild(tb); searchTabBtns.push(tb);
    }
    head.appendChild(tabs);
    const list = mk("div", { className: "agy-mm-search-list" });
    panel.appendChild(head); panel.appendChild(list);
    (hostCard.appendChild || hostCard.append).call(hostCard, panel);
    searchBoundInput = input; searchPanelEl = panel; searchListEl = list;
    searchInputListener = () => {
      if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
      searchDebounceTimer = setTimeout(() => { searchDebounceTimer = null; executeFullTextSearch(input.value || ""); }, 220);
    };
    input.addEventListener?.("input", searchInputListener);
    if (String(input.value || "").trim()) executeFullTextSearch(input.value);
  }

  // ---- 5. Compact Layout & 6. Thought Translate ----
  const syncCompactLayout = () => {
    if (destroyed) return;
    if (state.workbench.compactLayout) document.documentElement.setAttribute("data-agy-maomao-compact", "1");
    else document.documentElement.removeAttribute("data-agy-maomao-compact");
  };

  const thoughtStates = new Map(), translateQueue = [];
  let translateInflightCount = 0;

  function applyThoughtView(el, rec) {
    if (!rec?.box) return;
    if (rec.status === "done" && state.workbench.thoughtView === "immersive" && !rec.showOriginal) el.setAttribute("data-agy-maomao-thought-hidden", "1");
    else el.removeAttribute("data-agy-maomao-thought-hidden");
  }

  function renderThoughtBox(el, rec) {
    if (!rec.box || rec.box.isConnected === false) {
      const box = mk("div", { className: "agy-mm-thought-box", "data-agy-maomao-ui": "workbench", "data-agy-maomao-thought-box": "1" });
      if (el.parentElement?.insertBefore) el.parentElement.insertBefore(box, el.nextSibling || null); else el.appendChild?.(box);
      rec.box = box;
    }
    const box = rec.box;
    while (box.firstChild) box.removeChild(box.firstChild);
    const head = mk("div", { className: "agy-mm-thought-head" });
    const modeLbl = state.workbench.thoughtTranslate === "openai" ? "OpenAI 译文" : "思考译文";
    head.appendChild(mk("span", null, rec.status === "loading" ? modeLbl + " · 翻译中…" : rec.status === "error" ? modeLbl + " · 降级显示原文" : modeLbl + (state.workbench.thoughtView === "bilingual" ? " · 双语" : " · 沉浸")));
    const actions = mk("div", { className: "agy-mm-thought-actions" });
    if (rec.status === "done" && state.workbench.thoughtView === "immersive") {
      const tg = mk("button", { type: "button", className: "agy-mm-thought-btn" }, rec.showOriginal ? "隐藏原文" : "显示原文");
      tg.addEventListener("click", () => { rec.showOriginal = !rec.showOriginal; applyThoughtView(el, rec); renderThoughtBox(el, rec); });
      actions.appendChild(tg);
    }
    const retry = mk("button", { type: "button", className: "agy-mm-thought-btn", "data-agy-maomao-retranslate": "1" }, rec.status === "error" ? "重试" : "重译");
    retry.addEventListener("click", () => enqueueThoughtTranslation(el, true));
    actions.appendChild(retry); head.appendChild(actions); box.appendChild(head);
    box.appendChild(mk("div", { className: "agy-mm-thought-body" }, rec.status === "done" ? rec.translatedText : rec.status === "error" ? (rec.errorMessage || "翻译服务暂不可用，已保留原始思考内容。") : "正在转译思考过程…"));
    applyThoughtView(el, rec);
  }

  function pumpTranslateQueue() {
    while (translateInflightCount < TRANSLATE_MAX_CONCURRENCY && translateQueue.length > 0) {
      if (destroyed || state.workbench.thoughtTranslate === "off") { translateQueue.length = 0; return; }
      const el = translateQueue.shift(), rec = thoughtStates.get(el);
      if (!rec || el.isConnected === false) continue;
      const url = apiUrl("/api/maomao/translate");
      if (!url || typeof fetch !== "function") { rec.status = "error"; rec.errorMessage = "未连接本地翻译服务，已保留原文"; renderThoughtBox(el, rec); continue; }
      translateInflightCount++; rec.status = "loading"; renderThoughtBox(el, rec);
      const ctrl = typeof AbortController === "function" ? new AbortController() : null;
      rec.abortCtrl = ctrl;
      const payload = { text: rec.sourceText, mode: state.workbench.thoughtTranslate, view: state.workbench.thoughtView, endpoint: state.workbench.thoughtEndpoint || "", model: state.workbench.thoughtModel || "", ...(state.workbench.thoughtApiKey ? { apiKey: state.workbench.thoughtApiKey } : {}) };
      fetch(url, { method: "POST", headers: apiHeaders(true), body: JSON.stringify(payload), signal: ctrl?.signal })
        .then((res) => { if (!res?.ok) throw new Error("HTTP " + (res ? res.status : "error")); return res.json(); })
        .then((json) => {
          if (destroyed || state.workbench.thoughtTranslate === "off") return;
          const out = json?.translatedText || json?.translation || json?.text || "";
          if (!out) throw new Error(json?.error || "译文为空");
          rec.status = "done"; rec.translatedText = String(out); rec.errorMessage = ""; renderThoughtBox(el, rec);
        })
        .catch((err) => {
          if (err?.name === "AbortError" || destroyed || state.workbench.thoughtTranslate === "off") return;
          rec.status = "error"; rec.errorMessage = err?.message || "翻译失败，已保留原文"; renderThoughtBox(el, rec);
        })
        .finally(() => { rec.abortCtrl = null; translateInflightCount = Math.max(0, translateInflightCount - 1); pumpTranslateQueue(); });
    }
  }

  function enqueueThoughtTranslation(el, force) {
    if (destroyed || state.workbench.thoughtTranslate === "off") return;
    const text = String(el.textContent || "").trim();
    if (text.length < 24 || !/[A-Za-z]{3,}/.test(text)) return;
    let rec = thoughtStates.get(el);
    if (!rec) { rec = { sourceText: text, translatedText: "", errorMessage: "", box: null, settleTimer: null, abortCtrl: null, status: "idle", showOriginal: false }; thoughtStates.set(el, rec); }
    else if (!force && rec.sourceText === text && (rec.status === "done" || rec.status === "loading")) { applyThoughtView(el, rec); return; }
    rec.sourceText = text;
    if (rec.settleTimer) { clearTimeout(rec.settleTimer); rec.settleTimer = null; }
    const submit = () => { rec.settleTimer = null; if (!destroyed && state.workbench.thoughtTranslate !== "off") { if (!translateQueue.includes(el)) translateQueue.push(el); pumpTranslateQueue(); } };
    if (force) submit(); else rec.settleTimer = setTimeout(submit, 450);
  }

  function scanThoughtTranslate() {
    if (state.workbench.thoughtTranslate === "off" || destroyed || typeof document.querySelectorAll !== "function") return;
    const blocks = document.querySelectorAll('[data-testid*="thought-content"], [data-testid*="thinking-content"], [data-testid*="reasoning-content"], [data-thought-body="true"], .agy-thought-body');
    for (let i = 0; i < blocks.length; i++) {
      const el = blocks[i];
      if (el && el.isConnected !== false && !el.closest?.("[data-agy-maomao-ui]")) enqueueThoughtTranslation(el, false);
    }
  }

  function cleanupThoughtTranslate() {
    translateQueue.length = 0;
    for (const [el, rec] of thoughtStates.entries()) {
      if (rec.settleTimer) clearTimeout(rec.settleTimer);
      try { rec.abortCtrl?.abort(); } catch {}
      try { rec.box?.remove(); } catch {}
      try { el.removeAttribute("data-agy-maomao-thought-hidden"); } catch {}
    }
    thoughtStates.clear();
  }

  // Prune detached DOM nodes so old React Fiber trees can be garbage-collected immediately!
  function pruneDetached() {
    for (const item of codeFoldTracked) {
      if (item.pre.isConnected === false) { try { item.bar.remove(); } catch {} codeFoldTracked.delete(item); }
    }
    for (const item of diffTracked) {
      if (item.chip.isConnected === false) { try { item.btn.remove(); } catch {} try { item.panel?.remove(); } catch {} diffTracked.delete(item); }
    }
    for (const [el, rec] of thoughtStates.entries()) {
      if (el.isConnected === false) {
        if (rec.settleTimer) clearTimeout(rec.settleTimer);
        try { rec.abortCtrl?.abort(); } catch {}
        try { rec.box?.remove(); } catch {}
        thoughtStates.delete(el);
      }
    }
  }

  // ---- Unified Throttled MutationObserver ----
  const EDIT_MUTATION_SKIP_SEL = '[data-lexical-editor="true"],[data-testid="agent-input-box"],.surface-composer,[contenteditable="true"],[contenteditable=""],textarea,input,.monaco-editor,.cm-editor,.xterm,[data-agy-maomao-ui],#agy-maomao-pet-root';
  const WB_TYPING_GRACE_MS = 220;
  let observer = null, scanTimer = null, wbTypingUntil = 0, wbTypingHandler = null;
  let wbScanCount = 0, wbSkippedMutations = 0;

  function isWbEditableElement(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.tagName === "TEXTAREA" || el.tagName === "INPUT" || el.isContentEditable === true) return true;
    const ce = el.getAttribute?.("contenteditable");
    return ce === "" || ce === "true" || ce === "plaintext-only" || el.getAttribute?.("data-lexical-editor") === "true";
  }
  function isSkippedNode(node) {
    const el = node ? (node.nodeType === 1 ? node : node.parentElement) : null;
    if (!el || el.nodeType !== 1) return true;
    const ae = document.activeElement;
    if (ae && isWbEditableElement(ae) && (el === ae || ae.contains?.(el))) return true;
    return isWbEditableElement(el) || Boolean(el.closest?.(EDIT_MUTATION_SKIP_SEL));
  }
  function markWbTyping(ev) {
    if (destroyed || !ev) return;
    const el = ev.target && (ev.target.nodeType === 1 ? ev.target : ev.target.parentElement);
    if (el && (isWbEditableElement(el) || el.closest?.('[data-lexical-editor="true"],[contenteditable="true"],[contenteditable=""],textarea,input,.monaco-editor,.cm-editor'))) {
      wbTypingUntil = Date.now() + WB_TYPING_GRACE_MS;
    }
  }

  function runScans(ignoreTypingGrace) {
    scanTimer = null;
    if (destroyed) return;
    if (!ignoreTypingGrace) {
      const now = Date.now();
      if (now < wbTypingUntil) { scanTimer = setTimeout(() => runScans(false), Math.max(24, wbTypingUntil - now + 16)); return; }
    }
    wbScanCount++;
    pruneDetached();
    if (state.workbench.codeFold) scanCodeFold();
    if (state.workbench.inlineDiff) scanInlineDiff();
    if (state.workbench.fullTextSearch) scanFullTextSearch();
    if (state.workbench.thoughtTranslate !== "off") scanThoughtTranslate();
    try { observer?.takeRecords?.(); } catch {}
  }

  function scheduleScan() {
    if (scanTimer !== null || destroyed) return;
    const now = Date.now();
    scanTimer = setTimeout(() => runScans(false), now < wbTypingUntil ? Math.max(90, wbTypingUntil - now + 16) : 90);
  }

  function detachWbTypingListeners() {
    if (wbTypingHandler) {
      document.removeEventListener?.("keydown", wbTypingHandler, true);
      document.removeEventListener?.("input", wbTypingHandler, true);
      wbTypingHandler = null;
    }
  }

  function reconcileObserver() {
    if (destroyed) return;
    const w = state.workbench;
    const needObs = Boolean(w.codeFold || w.inlineDiff || w.fullTextSearch || w.thoughtTranslate !== "off");
    if (needObs && !observer && typeof MutationObserver === "function") {
      const target = document.body || document.documentElement;
      if (target) {
        if (!wbTypingHandler && document.addEventListener) {
          wbTypingHandler = markWbTyping;
          document.addEventListener("keydown", wbTypingHandler, { capture: true, passive: true });
          document.addEventListener("input", wbTypingHandler, { capture: true, passive: true });
        }
        observer = new MutationObserver((records) => {
          if (destroyed) return;
          for (let i = 0; i < records.length; i++) {
            if (isSkippedNode(records[i].target)) { wbSkippedMutations++; continue; }
            scheduleScan(); return;
          }
        });
        try { observer.observe(target, { childList: true, subtree: true }); } catch { observer = null; }
      }
    } else if (!needObs && observer) {
      try { observer.disconnect(); } catch {} observer = null;
      detachWbTypingListeners();
      if (scanTimer !== null) { clearTimeout(scanTimer); scanTimer = null; }
    }
  }

  function reconcileAll() {
    if (destroyed) return;
    purgeLegacyOutlineNodes();
    syncSurfaceTheme();
    startSurfaceObserver();
    const w = state.workbench;
    if (!w.codeFold) cleanupCodeFold(); else scanCodeFold();
    if (!w.contextMenu) cleanupContextMenu(); else ensureContextMenu();
    if (!w.inlineDiff) cleanupInlineDiff(); else scanInlineDiff();
    if (!w.fullTextSearch) unmountSearchEnhancer(); else scanFullTextSearch();
    syncCompactLayout();
    if (w.thoughtTranslate === "off") cleanupThoughtTranslate();
    else { for (const [el, rec] of thoughtStates.entries()) { applyThoughtView(el, rec); if (rec.box) renderThoughtBox(el, rec); } scanThoughtTranslate(); }
    reconcileObserver();
    try { observer?.takeRecords?.(); } catch {}
  }

  const handle = {
    rev: REV, owner: state.owner, lastSeen: Date.now(),
    touch() { handle.lastSeen = Date.now(); },
    status() {
      const w = state.workbench;
      return {
        applied: !destroyed, rev: REV, owner: handle.owner, surface: currentSurface,
        workbench: { codeFold: w.codeFold, contextMenu: w.contextMenu, inlineDiff: w.inlineDiff, fullTextSearch: w.fullTextSearch, compactLayout: w.compactLayout, thoughtTranslate: w.thoughtTranslate, thoughtView: w.thoughtView },
        counts: { codeFoldBlocks: codeFoldTracked.size, diffChips: diffTracked.size, thoughtBlocks: thoughtStates.size, scans: wbScanCount, skippedMutations: wbSkippedMutations },
      };
    },
    update(nextCfg) {
      if (destroyed) return handle.status();
      const prevMode = state.workbench.thoughtTranslate, next = normalizeConfig(nextCfg);
      if (next.owner) handle.owner = next.owner;
      state = next; handle.lastSeen = Date.now();
      if (prevMode !== state.workbench.thoughtTranslate && prevMode !== "off" && state.workbench.thoughtTranslate !== "off") cleanupThoughtTranslate();
      reconcileAll();
      return handle.status();
    },
    scanNow() { if (!destroyed) runScans(true); return handle.status(); },
    destroy() {
      if (destroyed) return { removed: true };
      destroyed = true;
      if (scanTimer !== null) { clearTimeout(scanTimer); scanTimer = null; }
      if (toastTimer !== null) { clearTimeout(toastTimer); toastTimer = null; }
      try { toastEl?.remove(); } catch {} toastEl = null;
      try { observer?.disconnect(); } catch {} observer = null;
      stopSurfaceObserver(); detachWbTypingListeners();
      cleanupCodeFold(); purgeLegacyOutlineNodes(); cleanupContextMenu(); cleanupInlineDiff(); unmountSearchEnhancer(); cleanupThoughtTranslate();
      try { document.documentElement.removeAttribute("data-agy-maomao-compact"); } catch {}
      try { document.documentElement.removeAttribute("data-agy-maomao-wb-surface"); } catch {}
      try { styleEl.remove(); } catch {}
      if (window[KEY] === handle) delete window[KEY];
      return { removed: true };
    },
  };

  window[KEY] = handle;
  reconcileAll();
  return handle.status();
}

module.exports = { installWorkbenchEnhancer, WORKBENCH_KEY, WORKBENCH_REV };
