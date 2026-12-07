(() => {
  const $ = (id) => document.getElementById(id);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const mk = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  try {
    if (!window.parent || window.parent === window) document.documentElement.dataset.ssStandalone = "1";
  } catch {}

  const GLASS_PRESETS = {
    off: { sidebar: [100, 0], content: [100, 0], overlay: [100, 0], control: [100, 0], header: [100, 0], bar: [100, 0] },
    light: { sidebar: [88, 10], content: [82, 12], overlay: [84, 16], control: [86, 10], header: [92, 8], bar: [90, 8] },
    balanced: { sidebar: [78, 18], content: [60, 22], overlay: [68, 24], control: [72, 14], header: [84, 14], bar: [80, 14] },
    clear: { sidebar: [0, 14], content: [0, 16], overlay: [24, 22], control: [0, 12], header: [0, 10], bar: [0, 12] },
  };
  const GLASS_REGIONS = [
    ["sidebar", "侧边栏与标题栏"], ["content", "页面"], ["overlay", "浮层与对话框"],
    ["control", "控件"], ["header", "顶栏"], ["bar", "页内工具条"],
  ];
  const GLASS_COLORS = [
    ["#38bdf8", "冰川青"], ["#6366f1", "靛蓝紫"], ["#10b981", "薄荷绿"], ["#f43f5e", "蔷薇粉"], ["#f59e0b", "琥珀橙"],
  ];
  const ACCENT_PRESETS = [
    ["", "官方默认", "#7c6cf6"], ["#2563eb", "晴空蓝"], ["#0d9488", "松石青"],
    ["#16a34a", "翡翠绿"], ["#ea580c", "暖日橙"], ["#db2777", "樱花粉"], ["#52525b", "石墨灰"],
  ];
  const FONT_ROLES = [["main", "正文"], ["secondary", "次要文字"], ["muted", "弱化说明"], ["faint", "极小说明"]];

  const IDS = [
    "errorBanner", "toastBanner", "cdpWarnBanner", "btnRelaunchHost", "btnRelaunchHostEnh", "btnForceReloadAll",
    "hostDot", "hostStatusLabel", "hostStatusDetail", "petDot", "petStatusLabel",
    "pluginVersionPill", "pluginVersionText", "updateBadgeDot", "activeModulesSummary",
    "btnExportConfig", "btnImportConfig", "inputImportConfig", "chkSkinEnabled", "btnRefresh",
    "activeMediaName", "activeMediaBadge", "btnPickMedia", "btnSelectPreset", "pathForm", "inputMediaPath",
    "recentWrap", "recentList", "videoControls", "chkVideoMuted", "chkVideoSmoothMode", "btnVideoPause",
    "selPlaybackRate", "previewStage", "previewImg", "previewVideo", "previewScrim",
    "rngOpacity", "valOpacity", "rngZoom", "valZoom", "rngScrim", "valScrim", "btnResetCamera",
    "glassColorPick", "glassRegionList", "rngGlassRadius", "valGlassRadius",
    "rngChatWidth", "valChatWidth", "fontAccentPick", "fontRoleList", "beamPaletteRow",
    "usageSummarySub", "kpiTotalTokens", "kpiCacheHit", "kpiRequests", "kpiCacheSize", "btnRefreshUsage",
    "telemetrySubOpts", "vialStyleRow", "effortSubOpts", "i18nSubOpts",
    "embeddedPetBadge", "petPokeRow", "petConfigCard", "petInteractCard", "petSnapRow", "petSnapHint", "petSoundDetails",
    "btnPokePet", "rngPetScale", "valPetScale", "rngPetOpacity", "valPetOpacity",
    "selPetSoundPack", "rngPetVolume", "valPetVolume",
    "thoughtConfigWrap", "thoughtOpenaiFields", "inputThoughtEndpoint", "inputThoughtModel", "inputThoughtApiKey",
    "btnSaveThoughtCfg", "debugPortStatus", "btnEnsureDebugPort", "archiveSummary", "btnScanArchive",
    "btnRunArchive", "archiveBatchList", "selGomemlimit", "gomemlimitStatus", "btnApplyGomemlimit",
    "legacyWidgetBox", "btnStopLegacyWidget", "agyVersionLabel", "i18nOverrideLabel", "btnReloadI18n",
    "btnSyncReloadI18n", "pluginUpdateCard", "updateCurVer", "updateStatusText", "btnCheckUpdate",
    "btnApplyUpdate", "updateNotesBox", "updateNotesText", "updateReleaseLink",
  ];
  const el = Object.fromEntries(IDS.map((id) => [id, $(id)]));
  Object.assign(el, {
    tabs: $$("[data-tab]"),
    panels: $$("[data-panel]"),
    outputModeBtns: $$("[data-output-mode]"),
    fitBtns: $$("[data-fit]"),
    themeStyleBtns: $$("[data-theme-style]"),
    glassPresetBtns: $$("[data-glass-preset]"),
    chatWidthBtns: $$("[data-chat-width]"),
    fontDarkBtns: $$("[data-dark-sep]"),
    usageRangeBtns: $$("[data-usage-range]"),
    featureToggles: $$("button.toggle-btn[data-fkey]"),
    featureOptionBtns: $$("[data-fopt]"),
  });

  let latestState = null, dragging = null, fontPicker = null;
  let loadedVideoSrc = "", loadedImgSrc = "";
  let debounceTimer = null, toastTimer = null, stateInFlight = false;
  let isInteracting = false, currentTab = "wallpaper", currentUsageRange = "today";
  let scannedArchivableIds = [];
  const sig = { theme: "", recent: "", glassPick: "", glassRegions: "", fontAccent: "", fontRoles: "", modPills: "", archive: "" };

  const setError = (msg) => {
    if (!el.errorBanner) return;
    el.errorBanner.textContent = msg || "";
    el.errorBanner.classList.toggle("hidden", !msg);
  };
  const showToast = (msg) => {
    if (!el.toastBanner) return;
    clearTimeout(toastTimer);
    el.toastBanner.textContent = msg;
    el.toastBanner.classList.remove("hidden");
    toastTimer = setTimeout(() => el.toastBanner.classList.add("hidden"), 3400);
  };
  const formatCompactNumber = (num) => {
    const n = Number(num || 0);
    if (!Number.isFinite(n)) return "0";
    if (n >= 1e9) return (n / 1e9).toFixed(2) + "B";
    if (n >= 1e6) return (n / 1e6).toFixed(2) + "M";
    if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
    return String(Math.round(n));
  };
  const formatBytes = (bytes) => {
    const n = Number(bytes || 0);
    if (!Number.isFinite(n) || n <= 0) return "0 B";
    if (n >= 1073741824) return (n / 1073741824).toFixed(2) + " GB";
    if (n >= 1048576) return (n / 1048576).toFixed(1) + " MB";
    if (n >= 1024) return (n / 1024).toFixed(0) + " KB";
    return n + " B";
  };

  async function requestJson(routePath, method = "GET", body = null) {
    const init = { method, headers: {} };
    if (body !== null) {
      init.headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(body);
    }
    const res = window.sidecar && typeof window.sidecar.fetch === "function"
      ? await window.sidecar.fetch(routePath, init)
      : await fetch("." + routePath, init);
    const text = await res.text();
    let parsed = {};
    if (text) { try { parsed = JSON.parse(text); } catch { parsed = { error: text }; } }
    if (!res.ok) throw new Error(parsed.error || `请求失败 (${res.status})`);
    return parsed;
  }

  const setSwitchState = (btn, checked) => { if (btn) btn.setAttribute("aria-checked", checked ? "true" : "false"); };
  const isSwitchChecked = (btn) => btn?.getAttribute("aria-checked") === "true";
  const getFeaturePath = (features, dotted) => { const [s, k] = dotted.split("."); return features?.[s]?.[k]; };
  const buildFeaturePatch = (dotted, value) => {
    const [s, k] = dotted.split(".");
    const patch = { features: { [s]: { [k]: value } } };
    // 防冲突联动：开启底栏遥测时若历史配置停留在 barMode=off，自动恢复 auto
    if (dotted === "telemetry.enabled" && value === true && latestState?.settings?.features?.telemetry?.barMode === "off") {
      patch.features.telemetry.barMode = "auto";
    }
    return patch;
  };

  const scheduleSave = (patch) => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => saveSettings(patch), 180);
  };
  async function saveSettings(patch) {
    try { setError(""); renderState(await requestJson("/api/settings", "POST", patch)); }
    catch (err) { setError(err.message); }
  }

  function switchTab(target) {
    closeFontPicker();
    currentTab = target;
    for (const t of el.tabs) {
      const on = t.dataset.tab === target;
      t.classList.toggle("active", on);
      t.setAttribute("aria-selected", String(on));
    }
    for (const p of el.panels) p.classList.toggle("hidden", p.dataset.panel !== target);
    if (target === "workbench") loadUsageCard().catch(() => {});
    else if (target === "system") loadSystemMaint().catch(() => {});
  }

  // ── 四表面态精准检测（dark / light / glass-dark / glass-light）与主题同步 ──
  function parseColorLuminance(raw) {
    if (typeof raw !== "string") return null;
    const str = raw.trim().toLowerCase();
    if (!str || str === "transparent" || str === "none") return null;
    let r = 0, g = 0, b = 0, a = 1;
    const hex6 = /^#([0-9a-f]{6})$/.exec(str);
    const hex3 = /^#([0-9a-f]{3})$/.exec(str);
    const rgb = /^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(str);
    if (hex6) { const n = parseInt(hex6[1], 16); r = (n >> 16) & 255; g = (n >> 8) & 255; b = n & 255; }
    else if (hex3) { r = parseInt(hex3[1][0] + hex3[1][0], 16); g = parseInt(hex3[1][1] + hex3[1][1], 16); b = parseInt(hex3[1][2] + hex3[1][2], 16); }
    else if (rgb) {
      r = Number(rgb[1]); g = Number(rgb[2]); b = Number(rgb[3]);
      if (rgb[4] !== undefined) a = rgb[4].endsWith("%") ? parseFloat(rgb[4]) / 100 : Number(rgb[4]);
    } else return null;
    if (!Number.isFinite(a) || a < 0.2) return null;
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  }

  function detectPanelDark(state) {
    if (typeof state?.hostDark === "boolean") return state.hostDark;
    const docEl = document.documentElement;
    const attrTheme = (docEl.dataset.theme || docEl.getAttribute("data-theme") || "").toLowerCase();
    if (attrTheme === "dark") return true;
    if (attrTheme === "light") return false;
    if (docEl.classList.contains("dark") || document.body?.classList?.contains("dark")) return true;
    if (docEl.classList.contains("light") || document.body?.classList?.contains("light")) return false;
    try {
      const cs = getComputedStyle(docEl);
      const bgLum = parseColorLuminance(cs.getPropertyValue("--background"));
      if (bgLum !== null) return bgLum <= 0.52;
      const fgLum = parseColorLuminance(cs.getPropertyValue("--foreground"));
      if (fgLum !== null) return fgLum >= 0.48;
    } catch {}
    try { if (window.matchMedia) return window.matchMedia("(prefers-color-scheme: dark)").matches; } catch {}
    return true;
  }

  function resolveSurfaceMode(state) {
    const isDark = detectPanelDark(state);
    const isGlass = Boolean(state?.settings?.enabled);
    return { isDark, isGlass, surface: isGlass ? (isDark ? "glass-dark" : "glass-light") : (isDark ? "dark" : "light") };
  }

  function syncPanelOwnTheme(s, state = latestState) {
    const g = s.glass || {}, regions = g.regions || {}, f = s.font || {};
    const themeStyle = g.themeStyle === "official" ? "official" : "star-neko";
    const { isDark, surface } = resolveSurfaceMode(state || { settings: s });
    const rawRadius = Number(g.radius);
    const radius = Number.isFinite(rawRadius) ? Math.min(24, Math.max(8, Math.round(rawRadius))) : 16;
    const tint = g.tint || (isDark ? "#ffffff" : "#f8fafc");
    const pal = isDark && f.darkSeparate ? { ...(f.colors || {}), ...(f.colorsDark || {}) } : (f.colors || {});
    const nextSig = `${themeStyle}|${surface}|${radius}|${tint}|${regions.content?.fill}:${regions.content?.blur}|${regions.overlay?.fill}:${regions.overlay?.blur}|${f.accent || ""}|${pal.main || ""}|${pal.secondary || ""}|${pal.muted || ""}|${pal.faint || ""}`;
    if (sig.theme === nextSig) return;
    sig.theme = nextSig;

    const docEl = document.documentElement, rs = docEl.style;
    docEl.dataset.ssThemeStyle = themeStyle;
    docEl.dataset.ssSurface = surface;
    docEl.dataset.ssPolarity = isDark ? "dark" : "light";
    rs.colorScheme = isDark ? "dark" : "light";
    rs.setProperty("--ss-radius", radius + "px");
    rs.setProperty("--ss-glass-tint", tint);
    if (regions.content) {
      rs.setProperty("--ss-glass-content-fill", Math.max(18, regions.content.fill) + "%");
      rs.setProperty("--ss-glass-content-blur", regions.content.blur + "px");
    }
    if (regions.overlay) {
      rs.setProperty("--ss-glass-overlay-fill", Math.max(24, regions.overlay.fill) + "%");
      rs.setProperty("--ss-glass-overlay-blur", Math.max(10, regions.overlay.blur) + "px");
    }
    for (const [prop, val] of [
      ["--ss-accent", f.accent], ["--ss-fg", pal.main], ["--ss-fg-2", pal.secondary],
      ["--ss-muted", pal.muted], ["--ss-faint", pal.faint],
    ]) {
      if (val) rs.setProperty(prop, val);
      else rs.removeProperty(prop);
    }
  }

  // ── HSV 取色器 ──
  const hexToRgb = (hex) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
    if (!m) return [255, 255, 255];
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const rgbHex = (r, g, b) => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  function rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0;
    if (d) {
      h = (mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
      if (h < 0) h += 360;
    }
    return [h, mx ? d / mx : 0, mx];
  }
  function hsvToRgb(h, s, v) {
    const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
  }

  function closeFontPicker() {
    if (!fontPicker) return;
    if (fontPicker.onDoc) document.removeEventListener("pointerdown", fontPicker.onDoc, true);
    fontPicker.el.remove();
    fontPicker = null;
    isInteracting = false;
  }

  function openFontPicker(anchor, initialHex, onApply) {
    closeFontPicker();
    isInteracting = true;
    let [h, s, v] = rgbToHsv(...hexToRgb(initialHex || "#ffffff"));
    const picker = mk("div", "fc-picker");
    picker.innerHTML =
      '<div class="fc-picker-bar"><span>选择颜色</span><button type="button" class="fc-picker-close" aria-label="关闭">✕</button></div>' +
      '<div class="fc-sv"><div class="fc-sv-white"></div><div class="fc-sv-black"></div><span class="fc-sv-thumb"></span></div>' +
      '<div class="fc-hue"><span class="fc-hue-thumb"></span></div>' +
      '<div class="fc-picker-foot"><button type="button" class="fc-clear">清除</button><input class="fc-hex-input" spellcheck="false" maxlength="7"></div>';
    document.body.appendChild(picker);

    const rect = anchor.getBoundingClientRect();
    picker.style.left = Math.max(8, Math.min(window.innerWidth - 236, rect.left - 110)) + "px";
    picker.style.top = Math.max(8, Math.min(window.innerHeight - 280, rect.bottom + 8)) + "px";

    const sv = picker.querySelector(".fc-sv"), svThumb = picker.querySelector(".fc-sv-thumb");
    const hue = picker.querySelector(".fc-hue"), hueThumb = picker.querySelector(".fc-hue-thumb");
    const hexIn = picker.querySelector(".fc-hex-input");
    const paint = (emit = true) => {
      sv.style.background = `hsl(${h}, 100%, 50%)`;
      svThumb.style.left = s * 100 + "%";
      svThumb.style.top = (1 - v) * 100 + "%";
      hueThumb.style.left = (h / 360) * 100 + "%";
      const out = rgbHex(...hsvToRgb(h, s, v));
      if (document.activeElement !== hexIn) hexIn.value = out;
      if (emit) onApply(out);
    };
    const bindDrag = (node, calcFn) => {
      node.addEventListener("pointerdown", (ev) => {
        ev.preventDefault();
        node.setPointerCapture(ev.pointerId);
        calcFn(ev);
        const mv = (e2) => calcFn(e2);
        const up = () => {
          node.removeEventListener("pointermove", mv);
          node.removeEventListener("pointerup", up);
          node.removeEventListener("pointercancel", up);
        };
        node.addEventListener("pointermove", mv);
        node.addEventListener("pointerup", up);
        node.addEventListener("pointercancel", up);
      });
    };
    bindDrag(sv, (ev) => {
      const r = sv.getBoundingClientRect();
      s = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width));
      v = 1 - Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height));
      paint(true);
    });
    bindDrag(hue, (ev) => {
      const r = hue.getBoundingClientRect();
      h = 360 * Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width));
      paint(true);
    });
    hexIn.addEventListener("input", () => {
      if (!/^#[0-9a-f]{6}$/i.test(hexIn.value)) return;
      [h, s, v] = rgbToHsv(...hexToRgb(hexIn.value));
      paint(true);
    });
    picker.querySelector(".fc-clear").addEventListener("click", () => { onApply(""); closeFontPicker(); });
    picker.querySelector(".fc-picker-close").addEventListener("click", closeFontPicker);
    const onDoc = (ev) => { if (!picker.contains(ev.target) && !anchor.contains(ev.target)) closeFontPicker(); };
    document.addEventListener("pointerdown", onDoc, true);
    paint(false);
    fontPicker = { el: picker, onDoc };
  }

  // ── 预览与各区域渲染（全量差分守卫） ──
  function updatePreviewMedia(state) {
    const s = state.settings, media = state.activeMedia || {};
    const isVideo = media.mediaKind === "video" && !media.wallpaperError && media.mediaUrl;
    const fitMode = s.fit === "adaptive" ? "cover" : s.fit;
    const opacity = String(s.enabled ? s.opacity / 100 : 0.35);
    const objectPos = `${s.positionX}% ${s.positionY}%`, transform = `scale(${s.zoom})`;
    const target = isVideo ? el.previewVideo : el.previewImg;

    if (isVideo) {
      el.previewImg.classList.add("hidden");
      el.previewVideo.classList.remove("hidden");
      el.previewVideo.autoplay = false;
      el.previewVideo.loop = false;
      el.previewVideo.muted = true;
      if (loadedVideoSrc !== media.mediaUrl) {
        loadedVideoSrc = media.mediaUrl;
        const pausePreview = () => { if (loadedVideoSrc === media.mediaUrl) el.previewVideo.pause(); };
        el.previewVideo.onloadeddata = () => {
          const dur = el.previewVideo.duration;
          if (Number.isFinite(dur) && dur > 0.25 && el.previewVideo.currentTime < 0.05) {
            el.previewVideo.onseeked = () => { el.previewVideo.onseeked = null; pausePreview(); };
            try { el.previewVideo.currentTime = 0.1; return; } catch {}
          }
          pausePreview();
        };
        el.previewVideo.src = media.mediaUrl;
      } else {
        el.previewVideo.pause();
      }
    } else {
      el.previewVideo.classList.add("hidden");
      if (loadedVideoSrc) {
        el.previewVideo.pause();
        el.previewVideo.removeAttribute("src");
        el.previewVideo.load();
        loadedVideoSrc = "";
      }
      el.previewImg.classList.remove("hidden");
      const targetSrc = media.mediaUrl || "./preset-wallpaper.png";
      if (loadedImgSrc !== targetSrc) { loadedImgSrc = targetSrc; el.previewImg.src = targetSrc; }
    }
    target.style.objectFit = fitMode;
    target.style.objectPosition = objectPos;
    target.style.opacity = opacity;
    target.style.transform = transform;

    const scrimAlpha = Math.max(0, Math.min(0.6, (s.scrim ?? 12) / 100));
    el.previewScrim.style.background = `linear-gradient(180deg, rgba(16, 17, 24, ${scrimAlpha * 0.45}), rgba(10, 12, 18, ${scrimAlpha * 0.8}))`;
  }

  function renderRecentChips(state) {
    const items = state.recentItems || [];
    const activePath = state.settings.mediaType === "preset" ? "" : (state.settings.customMediaPath || "");
    const nextSig = activePath + "|" + items.map((i) => `${i.path}:${i.exists ? 1 : 0}:${i.kind}:${i.name}`).join(";");
    if (sig.recent === nextSig) return;
    sig.recent = nextSig;

    el.recentWrap.classList.toggle("hidden", !items.length);
    el.recentList.replaceChildren();
    for (const item of items) {
      const btn = mk("button", "ss-chip" + (activePath && item.path === activePath ? " active" : "") + (!item.exists ? " missing" : ""), `${item.kind === "video" ? "🎬" : "🖼"} ${item.name}`);
      btn.type = "button";
      btn.title = item.path;
      btn.addEventListener("click", async () => {
        try { setError(""); renderState(await requestJson("/api/select-media", "POST", { path: item.path })); }
        catch (err) { setError(err.message); }
      });
      el.recentList.appendChild(btn);
    }
  }

  function activeGlassPreset(regions) {
    for (const [id, shape] of Object.entries(GLASS_PRESETS)) {
      if (Object.entries(shape).every(([k, [f, b]]) => regions[k]?.fill === f && regions[k]?.blur === b)) return id;
    }
    return "custom";
  }

  function renderGlassControls(s) {
    const g = s.glass || { themeStyle: "star-neko", tint: "#ffffff", radius: 16, regions: {} };
    const themeStyle = g.themeStyle === "official" ? "official" : "star-neko";
    for (const btn of el.themeStyleBtns) btn.classList.toggle("active", btn.dataset.themeStyle === themeStyle);
    const regions = g.regions || {};
    const curPreset = activeGlassPreset(regions);
    for (const btn of el.glassPresetBtns) btn.classList.toggle("active", btn.dataset.glassPreset === curPreset);

    const curTint = (g.tint || "").toLowerCase();
    if (sig.glassPick !== curTint) {
      sig.glassPick = curTint;
      el.glassColorPick.replaceChildren();
      for (const [hex, title] of GLASS_COLORS) {
        const dot = mk("button", "ss-swatch-dot" + (curTint === hex ? " on" : ""));
        dot.type = "button"; dot.title = title; dot.style.setProperty("--sw", hex);
        dot.addEventListener("click", () => saveSettings({ glass: { tint: hex } }));
        el.glassColorPick.appendChild(dot);
      }
      const sw = mk("button", "ss-fc-swatch" + (curTint ? "" : " empty"));
      sw.type = "button"; sw.style.setProperty("--fc", curTint || "transparent"); sw.title = "自定义玻璃颜色";
      const hexCode = mk("code", "ss-fc-hex", curTint || "跟随主题");
      const resetBtn = mk("button", "ss-btn-link" + (curTint ? "" : " hidden"), "重置");
      resetBtn.type = "button";
      resetBtn.addEventListener("click", () => { closeFontPicker(); saveSettings({ glass: { tint: "" } }); });
      sw.addEventListener("click", () => {
        openFontPicker(sw, curTint || "#ffffff", (out) => {
          sw.style.setProperty("--fc", out || "transparent");
          sw.classList.toggle("empty", !out);
          hexCode.textContent = out || "跟随主题";
          resetBtn.classList.toggle("hidden", !out);
          document.documentElement.style.setProperty("--ss-glass-tint", out || "#ffffff");
          scheduleSave({ glass: { tint: out } });
        });
      });
      el.glassColorPick.append(sw, hexCode, resetBtn);
    }

    const regionSig = GLASS_REGIONS.map(([k]) => `${regions[k]?.fill ?? 70},${regions[k]?.blur ?? 16}`).join("|");
    if (!isInteracting && sig.glassRegions !== regionSig) {
      sig.glassRegions = regionSig;
      el.glassRegionList.replaceChildren();
      for (const [key, label] of GLASS_REGIONS) {
        const part = regions[key] || { fill: 70, blur: 16 };
        const row = mk("div", "ss-row"), who = mk("div", "ss-who"), sliders = mk("div", "ss-dual-sliders");
        who.appendChild(mk("div", "ss-name", label));
        const mine = { fill: Number(part.fill), blur: Number(part.blur) };
        for (const [metric, mLabel, max, unit] of [["fill", "不透明度", 100, "%"], ["blur", "模糊", 40, "px"]]) {
          const wrap = mk("label", "ss-mini-slider"), rng = mk("input"), out = mk("output", "", mine[metric] + unit);
          rng.type = "range"; rng.min = "0"; rng.max = String(max); rng.step = "1"; rng.value = String(mine[metric]);
          rng.addEventListener("pointerdown", () => { isInteracting = true; });
          rng.addEventListener("input", () => { mine[metric] = Number(rng.value); out.textContent = rng.value + unit; });
          rng.addEventListener("change", () => { isInteracting = false; saveSettings({ glass: { regions: { [key]: { ...mine } } } }); });
          wrap.append(mk("span", "", mLabel), rng, out);
          sliders.appendChild(wrap);
        }
        row.append(who, sliders);
        el.glassRegionList.appendChild(row);
      }
    }

    const rawRadius = Number(g.radius);
    const radiusVal = Number.isFinite(rawRadius) ? Math.min(24, Math.max(8, Math.round(rawRadius))) : 16;
    if (!isInteracting) el.rngGlassRadius.value = String(radiusVal);
    el.valGlassRadius.textContent = radiusVal + "px";
  }

  function buildFontRoleRow(roleKey, label, currentHex, fieldKey) {
    const row = mk("div", "ss-row"), who = mk("div", "ss-who"), actions = mk("div", "ss-color-actions");
    who.appendChild(mk("div", "ss-name", label));
    const sw = mk("button", "ss-fc-swatch" + (currentHex ? "" : " empty"));
    sw.type = "button"; sw.style.setProperty("--fc", currentHex || "transparent");
    const hexText = mk("code", "ss-fc-hex", currentHex || "跟随主题");
    const reset = mk("button", "ss-btn-link" + (currentHex ? "" : " hidden"), "重置");
    reset.type = "button";
    sw.addEventListener("click", () => {
      openFontPicker(sw, currentHex || "#ffffff", (out) => {
        sw.style.setProperty("--fc", out || "transparent");
        sw.classList.toggle("empty", !out);
        hexText.textContent = out || "跟随主题";
        reset.classList.toggle("hidden", !out);
        scheduleSave({ font: { [fieldKey]: { [roleKey]: out } } });
      });
    });
    reset.addEventListener("click", () => { closeFontPicker(); saveSettings({ font: { [fieldKey]: { [roleKey]: "" } } }); });
    actions.append(sw, hexText, reset);
    row.append(who, actions);
    return row;
  }

  function renderFontControls(s) {
    const f = s.font || { accent: "", darkSeparate: false, colors: {}, colorsDark: {} };
    const curAccent = (f.accent || "").toLowerCase();
    if (sig.fontAccent !== curAccent) {
      sig.fontAccent = curAccent;
      el.fontAccentPick.replaceChildren();
      for (const [val, label, dotHex] of ACCENT_PRESETS) {
        const dot = mk("button", "ss-swatch-dot" + (curAccent === val ? " on" : ""));
        dot.type = "button"; dot.title = label; dot.style.setProperty("--sw", dotHex || val);
        dot.addEventListener("click", () => saveSettings({ font: { accent: val } }));
        el.fontAccentPick.appendChild(dot);
      }
      const customDot = mk("button", "ss-fc-swatch" + (curAccent ? "" : " empty"));
      customDot.type = "button"; customDot.style.setProperty("--fc", curAccent || "transparent"); customDot.title = "自定义强调色";
      customDot.addEventListener("click", () => {
        openFontPicker(customDot, curAccent || "#7c6cf6", (out) => {
          customDot.style.setProperty("--fc", out || "transparent");
          customDot.classList.toggle("empty", !out);
          scheduleSave({ font: { accent: out } });
        });
      });
      el.fontAccentPick.appendChild(customDot);
    }
    for (const btn of el.fontDarkBtns) btn.classList.toggle("active", (btn.dataset.darkSep === "true") === Boolean(f.darkSeparate));

    const rolesSig = `${Boolean(f.darkSeparate)}|${FONT_ROLES.map(([r]) => `${f.colors?.[r] || ""},${f.colorsDark?.[r] || ""}`).join(";")}`;
    if (!isInteracting && sig.fontRoles !== rolesSig) {
      sig.fontRoles = rolesSig;
      el.fontRoleList.replaceChildren();
      for (const [role, label] of FONT_ROLES) el.fontRoleList.appendChild(buildFontRoleRow(role, label, f.colors?.[role] || "", "colors"));
      if (f.darkSeparate) {
        el.fontRoleList.appendChild(mk("div", "ss-split-head", "深色主题独立色值"));
        for (const [role, label] of FONT_ROLES) el.fontRoleList.appendChild(buildFontRoleRow(role, label, f.colorsDark?.[role] || "", "colorsDark"));
      }
    }
  }

  function renderFeatureControls(state) {
    const s = state.settings || {}, f = s.features || {};
    const pet = f.embeddedPet || {}, wb = f.workbench || {}, i18n = f.i18n || {}, tel = f.telemetry || {}, fx = f.motionFx || {}, beam = f.composerBeam || {}, eff = f.effortSlider || {};
    const telOn = Boolean(tel.enabled && tel.barMode !== "off");
    const fxOn = Boolean(fx.inkStreamFade || fx.semanticAura || fx.smoothCaret || fx.unreadBadge || beam.enabled || beam.quotaHalo);
    const pills = [
      ["壁纸", Boolean(s.enabled)],
      ["动效", fxOn],
      ["猫宠", Boolean(pet.enabled)],
      ["遥测", telOn],
      ["汉化", i18n.mode !== "off"],
      ["工作台", Boolean(wb.codeFold || wb.contextMenu || wb.inlineDiff || wb.fullTextSearch)],
    ];
    const modSig = pills.map(([, on]) => (on ? "1" : "0")).join("");
    if (sig.modPills !== modSig) {
      sig.modPills = modSig;
      el.activeModulesSummary.replaceChildren();
      for (const [label, active] of pills) el.activeModulesSummary.appendChild(mk("span", "ss-mod-pill" + (active ? " on" : ""), label));
    }

    el.petDot.className = pet.enabled ? "ss-dot ok" : "ss-dot";
    el.petStatusLabel.textContent = pet.enabled ? "猫宠内置" : "猫宠已关";
    el.embeddedPetBadge.textContent = pet.enabled ? "已内置运行" : "已关闭";
    el.embeddedPetBadge.className = pet.enabled ? "ss-tag ss-tag-ok" : "ss-tag";

    for (const btn of el.featureToggles) {
      if (btn.dataset.fkey === "telemetry.enabled") {
        setSwitchState(btn, telOn);
      } else {
        setSwitchState(btn, Boolean(getFeaturePath(f, btn.dataset.fkey)));
      }
    }
    for (const btn of el.featureOptionBtns) {
      const curVal = getFeaturePath(f, btn.dataset.fopt);
      const effectiveVal = btn.dataset.fopt === "telemetry.barMode" && curVal === "off" ? "auto" : curVal;
      btn.classList.toggle("active", String(effectiveVal ?? "") === String(btn.dataset.val));
    }

    // 防冲突联动显隐：禁用主开关时自动收起/灰显附属子项
    el.beamPaletteRow?.classList.toggle("hidden", !beam.enabled);
    el.petPokeRow?.classList.toggle("hidden", !pet.enabled);
    el.petConfigCard?.classList.toggle("hidden", !pet.enabled);
    el.petInteractCard?.classList.toggle("hidden", !pet.enabled);
    const isFreeDock = pet.dock === "free";
    el.petSnapRow?.classList.toggle("hidden", isFreeDock);
    el.petSoundDetails?.classList.toggle("hidden", pet.soundEnabled === false);
    el.telemetrySubOpts?.classList.toggle("hidden", !telOn);
    el.vialStyleRow?.classList.toggle("hidden", !tel.vialEnabled);
    el.effortSubOpts?.classList.toggle("hidden", !eff.enabled);
    el.i18nSubOpts?.classList.toggle("hidden", i18n.mode === "off");

    const scale = Number(pet.scale ?? 100), opacity = Number(pet.opacity ?? 100), volume = Number(pet.volume ?? 60);
    if (!isInteracting) {
      el.rngPetScale.value = String(scale);
      el.rngPetOpacity.value = String(opacity);
      el.rngPetVolume.value = String(volume);
    }
    el.valPetScale.textContent = Math.round(scale) + "%";
    el.valPetOpacity.textContent = Math.round(opacity) + "%";
    el.valPetVolume.textContent = Math.round(volume) + "%";
    if (pet.soundPack && el.selPetSoundPack.value !== pet.soundPack) el.selPetSoundPack.value = pet.soundPack;

    const ttMode = wb.thoughtTranslate || "off";
    el.thoughtConfigWrap.classList.toggle("hidden", ttMode === "off");
    el.thoughtOpenaiFields.classList.toggle("hidden", ttMode !== "openai");
    if (document.activeElement !== el.inputThoughtEndpoint) el.inputThoughtEndpoint.value = wb.thoughtEndpoint || "";
    if (document.activeElement !== el.inputThoughtModel) el.inputThoughtModel.value = wb.thoughtModel || "";
    if (document.activeElement !== el.inputThoughtApiKey) el.inputThoughtApiKey.value = wb.thoughtApiKey || "";
    el.legacyWidgetBox.classList.toggle("hidden", !state.widget?.running);

    const verStr = state.pluginVersion ? `v${String(state.pluginVersion).replace(/^v/i, "")}` : "v0.4.6";
    if (el.pluginVersionText) el.pluginVersionText.textContent = verStr;
    if (el.updateCurVer) el.updateCurVer.textContent = verStr;

    const agyVer = state.agyVersion || (state.status?.connected ? "已连接（未上报版本串）" : "等待连接 Antigravity");
    const reloadTime = state.lastI18nReloadAt ? ` · 上次重载 ${new Date(state.lastI18nReloadAt).toLocaleTimeString()}` : "";
    if (el.agyVersionLabel) el.agyVersionLabel.textContent = `AGY 版本：${agyVer}${reloadTime}`;
    if (el.i18nOverrideLabel) {
      const upText = state.lastAgyUpgradeReloadAt
        ? ` · 已响应 AGY 升级自动重载 (${new Date(state.lastAgyUpgradeReloadAt).toLocaleTimeString()})`
        : " · AGY 升级自动重载汉化";
      el.i18nOverrideLabel.textContent = `本地覆盖词条：${Number(state.i18nOverrideCount || 0)} 条${upText}`;
    }
    renderUpdateStatus(state.updateStatus);
  }

  // ── 独立无外部依赖的 Release Markdown 安全渲染区（供 plugin.test.cjs 切片单测） ──
  function isSafeHttpUrl(raw) {
    try {
      const u = new URL(String(raw || "").trim());
      return u.protocol === "https:" || u.protocol === "http:";
    } catch { return false; }
  }

  function appendInlineMarkdown(parent, text) {
    const src = String(text || "");
    const tokenRe = /`([^`\n]+)`|\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|__([^_]+)__|\*([^*\n]+)\*|~~([^~\n]+)~~|(https?:\/\/[^\s<>()]+[^\s<>().,;:!?"'\]])/g;
    let last = 0, m;
    while ((m = tokenRe.exec(src)) !== null) {
      if (m.index > last) parent.appendChild(document.createTextNode(src.slice(last, m.index)));
      if (m[1] !== undefined) {
        const code = document.createElement("code"); code.className = "ss-md-code"; code.textContent = m[1];
        parent.appendChild(code);
      } else if (m[2] !== undefined && m[3] !== undefined) {
        if (isSafeHttpUrl(m[3])) {
          const a = document.createElement("a");
          a.className = "ss-md-link"; a.href = m[3].trim(); a.target = "_blank"; a.rel = "noopener noreferrer";
          appendInlineMarkdown(a, m[2]); parent.appendChild(a);
        } else parent.appendChild(document.createTextNode(m[2]));
      } else if (m[4] !== undefined || m[5] !== undefined) {
        const strong = document.createElement("strong");
        appendInlineMarkdown(strong, m[4] !== undefined ? m[4] : m[5]); parent.appendChild(strong);
      } else if (m[6] !== undefined) {
        const em = document.createElement("em"); appendInlineMarkdown(em, m[6]); parent.appendChild(em);
      } else if (m[7] !== undefined) {
        const del = document.createElement("del"); appendInlineMarkdown(del, m[7]); parent.appendChild(del);
      } else if (m[8] !== undefined) {
        if (isSafeHttpUrl(m[8])) {
          const a = document.createElement("a");
          a.className = "ss-md-link"; a.href = m[8]; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = m[8];
          parent.appendChild(a);
        } else parent.appendChild(document.createTextNode(m[8]));
      }
      last = tokenRe.lastIndex;
    }
    if (last < src.length) parent.appendChild(document.createTextNode(src.slice(last)));
  }

  function renderMarkdownNotes(container, markdown) {
    if (!container) return;
    const normalized = String(markdown || "").replace(/\r\n?/g, "\n").trim();
    if (container.dataset && container.dataset.mdSrc === normalized) return;
    if (container.dataset) container.dataset.mdSrc = normalized;
    container.textContent = "";
    if (!normalized) return;

    const frag = document.createDocumentFragment(), lines = normalized.split("\n");
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { i += 1; continue; }
      if (/^\s*```([\w-]*)\s*$/.test(line)) {
        const codeLines = [];
        for (i += 1; i < lines.length && !/^\s*```\s*$/.test(lines[i]); i += 1) codeLines.push(lines[i]);
        if (i < lines.length) i += 1;
        const pre = document.createElement("pre"), code = document.createElement("code");
        pre.className = "ss-md-pre"; code.textContent = codeLines.join("\n");
        pre.appendChild(code); frag.appendChild(pre);
        continue;
      }
      if (/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line)) {
        const hr = document.createElement("hr"); hr.className = "ss-md-hr"; frag.appendChild(hr); i += 1; continue;
      }
      const headMatch = line.match(/^\s*(#{1,4})\s+(.+?)\s*#*$/);
      if (headMatch) {
        const lvl = Math.min(4, headMatch[1].length), h = document.createElement(`h${lvl}`);
        h.className = `ss-md-h ss-md-h${lvl}`; appendInlineMarkdown(h, headMatch[2]); frag.appendChild(h); i += 1; continue;
      }
      if (/^\s*>\s?/.test(line)) {
        const bq = document.createElement("blockquote"); bq.className = "ss-md-quote";
        for (let first = true; i < lines.length && /^\s*>\s?/.test(lines[i]); i += 1, first = false) {
          if (!first) bq.appendChild(document.createElement("br"));
          appendInlineMarkdown(bq, lines[i].replace(/^\s*>\s?/, ""));
        }
        frag.appendChild(bq); continue;
      }
      const listStart = line.match(/^(\s*)(?:([-*+])|(\d+)\.)\s+(.+)$/);
      if (listStart) {
        const baseIndent = listStart[1].length, rootOrdered = Boolean(listStart[3]);
        const listEl = document.createElement(rootOrdered ? "ol" : "ul"); listEl.className = "ss-md-list";
        let lastLi = null, lastSubList = null, lastSubOrdered = null;
        while (i < lines.length) {
          const itemMatch = lines[i].match(/^(\s*)(?:([-*+])|(\d+)\.)\s+(.+)$/);
          if (!itemMatch) break;
          const indent = itemMatch[1].length, ordered = Boolean(itemMatch[3]), body = itemMatch[4];
          if (indent >= baseIndent + 2 && lastLi) {
            if (!lastSubList || lastSubOrdered !== ordered) {
              lastSubList = document.createElement(ordered ? "ol" : "ul");
              lastSubList.className = "ss-md-sublist"; lastLi.appendChild(lastSubList); lastSubOrdered = ordered;
            }
            const subLi = document.createElement("li"); appendInlineMarkdown(subLi, body); lastSubList.appendChild(subLi);
          } else {
            if (ordered !== rootOrdered && indent <= baseIndent) break;
            const li = document.createElement("li"); appendInlineMarkdown(li, body); listEl.appendChild(li);
            lastLi = li; lastSubList = null; lastSubOrdered = null;
          }
          i += 1;
        }
        frag.appendChild(listEl); continue;
      }
      const paraLines = [];
      while (i < lines.length && lines[i].trim() && !/^\s*(?:```|#{1,4}\s+|>\s?|(?:---+|\*\*\*+|___+)\s*$|[-*+]\s+|\d+\.\s+)/.test(lines[i])) {
        paraLines.push(lines[i].trim()); i += 1;
      }
      if (paraLines.length) {
        const p = document.createElement("p"); p.className = "ss-md-p";
        paraLines.forEach((pl, idx) => { if (idx > 0) p.appendChild(document.createElement("br")); appendInlineMarkdown(p, pl); });
        frag.appendChild(p);
      } else i += 1;
    }
    container.appendChild(frag);
  }

  function renderUpdateStatus(up) {
    if (!up || !el.updateStatusText) return;
    const hasUpdate = Boolean(up.hasUpdate && up.downloadUrl);
    const cleanLatest = String(up.latestVersion || "").replace(/^v/i, "");
    el.updateBadgeDot?.classList.toggle("hidden", !hasUpdate);
    el.btnApplyUpdate?.classList.toggle("hidden", !hasUpdate);
    if (el.btnApplyUpdate) {
      el.btnApplyUpdate.disabled = Boolean(up.updating);
      el.btnApplyUpdate.textContent = up.updating ? "更新安装中…" : `一键更新至 v${cleanLatest}`;
    }
    if (el.btnCheckUpdate) el.btnCheckUpdate.disabled = Boolean(up.checking || up.updating);
    if (up.error) el.updateStatusText.textContent = `检查/更新提示：${up.error}`;
    else if (up.appliedVersion) el.updateStatusText.textContent = `已安装 v${String(up.appliedVersion).replace(/^v/i, "")}，正在平滑重载侧边栏…`;
    else if (hasUpdate) el.updateStatusText.textContent = `发现新版本 v${cleanLatest}${up.assetSize ? ` (${formatBytes(up.assetSize)})` : ""}，点击右侧一键更新并重载`;
    else if (up.checkedAt) el.updateStatusText.textContent = `已是最新版本（检测于 ${new Date(up.checkedAt).toLocaleTimeString()}）`;

    const notes = typeof up.releaseNotes === "string" ? up.releaseNotes.trim() : "";
    const relUrl = typeof up.releaseUrl === "string" && /^https:\/\/github\.com\//i.test(up.releaseUrl) ? up.releaseUrl : "";
    el.updateNotesBox?.classList.toggle("hidden", !notes && !relUrl);
    if (el.updateNotesText) renderMarkdownNotes(el.updateNotesText, notes || (relUrl ? "点击下方链接查看本版本详细更新日志。" : ""));
    if (el.updateReleaseLink) {
      if (relUrl) { el.updateReleaseLink.href = relUrl; el.updateReleaseLink.classList.remove("hidden"); }
      else el.updateReleaseLink.classList.add("hidden");
    }
  }

  function renderState(state) {
    latestState = state;
    const s = state.settings, media = state.activeMedia || {}, host = state.status || {};
    syncPanelOwnTheme(s, state);
    setError(state.wallpaperError || "");

    setSwitchState(el.chkSkinEnabled, Boolean(s.enabled));
    el.hostDot.className = host.applied ? "ss-dot ok" : host.connected ? "ss-dot warn" : "ss-dot";
    el.hostStatusLabel.textContent = host.applied ? "皮肤已生效" : host.connected ? "已连接宿主" : "未连接";
    el.hostStatusDetail.textContent = host.message || "等待检测 Antigravity";
    el.cdpWarnBanner?.classList.toggle("hidden", Boolean(host.connected));

    for (const btn of el.outputModeBtns) btn.classList.toggle("active", btn.dataset.outputMode === s.outputMode);
    for (const btn of el.fitBtns) btn.classList.toggle("active", btn.dataset.fit === s.fit);

    el.activeMediaBadge.textContent = s.mediaType === "video" ? "MP4 / 视频" : s.mediaType === "image" ? "自定义图片" : "内置预设";
    el.activeMediaName.textContent = media.mediaName || state.wallpaper || "Gemini 角色立绘预设";
    el.btnSelectPreset.classList.toggle("hidden", s.mediaType === "preset");
    if (document.activeElement !== el.inputMediaPath) el.inputMediaPath.value = s.mediaType === "preset" ? "" : s.customMediaPath || "";

    el.videoControls.classList.toggle("hidden", !(s.mediaType === "video" || media.mediaKind === "video"));
    setSwitchState(el.chkVideoMuted, s.videoMuted !== false);
    setSwitchState(el.chkVideoSmoothMode, s.videoSmoothMode !== false);
    el.btnVideoPause.textContent = s.videoPaused ? "继续" : "暂停";
    el.selPlaybackRate.value = String(s.videoPlaybackRate ?? 1);

    const chatWidth = Math.round(Number(s.chatWidth || 0));
    for (const btn of el.chatWidthBtns) {
      const target = Number(btn.dataset.chatWidth);
      btn.classList.toggle("active", chatWidth < 45 ? target === 0 : chatWidth === target);
    }
    if (!isInteracting) {
      el.rngChatWidth.value = String(chatWidth >= 45 ? chatWidth : 60);
      el.rngOpacity.value = String(s.opacity);
      el.rngScrim.value = String(s.scrim);
      el.rngZoom.value = String(s.zoom);
    }
    el.valChatWidth.textContent = chatWidth >= 45 ? chatWidth + "%" : "官方";
    el.valOpacity.textContent = Math.round(s.opacity) + "%";
    el.valScrim.textContent = Math.round(s.scrim) + "%";
    el.valZoom.textContent = Number(s.zoom).toFixed(2) + "x";

    renderRecentChips(state);
    updatePreviewMedia(state);
    renderGlassControls(s);
    renderFontControls(s);
    renderFeatureControls(state);
  }

  async function loadUsageCard() {
    try {
      const data = await requestJson(`/api/maomao/usage?range=${encodeURIComponent(currentUsageRange)}`, "GET");
      el.kpiTotalTokens.textContent = formatCompactNumber(data.totalTokens || 0);
      el.kpiCacheHit.textContent = typeof data.cacheHitPercent === "number" ? `${Math.round(data.cacheHitPercent)}%` : "—";
      const reqCount = Number(data.totalRequests || 0), anomalyCount = Array.isArray(data.cacheAnomalies) ? data.cacheAnomalies.length : 0;
      el.kpiRequests.textContent = anomalyCount > 0 ? `${reqCount} / ${anomalyCount}⚠` : String(reqCount);
      el.kpiCacheSize.textContent = formatBytes(data.cacheStats?.totalBytes || data.cacheSizeBytes || 0);
      const costText = typeof data.costUsd === "number" && data.costUsd > 0 ? `参考估值 $${data.costUsd.toFixed(2)}` : "本机只读遥测";
      el.usageSummarySub.textContent = `${costText} · ${data.cacheStats?.fileCount || 0} 个轨迹文件`;
    } catch { el.usageSummarySub.textContent = "遥测服务暂未就绪，等待会话数据…"; }
  }

  async function loadSystemMaint() {
    try {
      const [sys, batches] = await Promise.all([
        requestJson("/api/maomao/system/status", "GET"),
        requestJson("/api/maomao/archive/batches", "GET"),
      ]);
      if (sys?.debugPort) {
        const dp = sys.debugPort, sc = dp.shortcuts || {};
        el.debugPortStatus.textContent = dp.ready
          ? `调试端口已就绪 (:${dp.port}) · 快捷方式 ${sc.configured || 0}/${sc.total || 0}`
          : sc.total ? `调试端口未连接 · 快捷方式 ${sc.configured || 0}/${sc.total || 0} 已含调试参数` : "暂未检测到活动调试端口，点击修复快捷方式或调试重启";
      }
      if (sys?.gomemlimit) {
        const curVal = sys.gomemlimit.value || "";
        el.selGomemlimit.value = curVal;
        el.gomemlimitStatus.textContent = curVal ? `当前已设置 GOMEMLIMIT=${curVal}（重启 Antigravity 生效）` : "当前未限制（使用 Go 默认策略）";
      }
      renderArchiveBatches(batches?.batches || []);
    } catch {}
  }

  function renderArchiveBatches(batches) {
    const list = Array.isArray(batches) ? batches.slice(0, 6) : [];
    const nextSig = list.map((b) => `${b.batchId}:${b.itemCount ?? b.count ?? 0}:${b.totalBytes || 0}:${b.restorable === false ? 0 : 1}`).join("|");
    if (sig.archive === nextSig) return;
    sig.archive = nextSig;
    el.archiveBatchList.replaceChildren();
    el.archiveBatchList.classList.toggle("hidden", !list.length);
    for (const b of list) {
      const item = mk("div", "ss-batch-item");
      const count = b.itemCount ?? b.count ?? 0;
      const info = mk("span", "", `${b.batchId} · ${count} 个会话 (${formatBytes(b.totalBytes || 0)})${b.restorable === false ? "（已还原）" : ""}`);
      const btn = mk("button", "ss-btn ss-btn-sm", b.restorable === false ? "已还原" : "还原");
      btn.type = "button"; btn.disabled = b.restorable === false;
      btn.addEventListener("click", async () => {
        try {
          setError("");
          const res = await requestJson("/api/maomao/archive/restore", "POST", { batchId: b.batchId });
          if (res.ok === false) setError(res.message || res.error || "还原失败");
          else { showToast(res.message || `已无损还原批次 ${b.batchId}`); loadSystemMaint(); }
        } catch (err) { setError(err.message); }
      });
      item.append(info, btn);
      el.archiveBatchList.appendChild(item);
    }
  }

  async function fetchState() {
    if (stateInFlight) return;
    stateInFlight = true;
    try { renderState(await requestJson("/api/state", "GET")); }
    catch (err) { setError(err.message); }
    finally { stateInFlight = false; }
  }

  // ── 通用事件绑定辅助 ──
  const bindSwitch = (btn, onToggle) => btn?.addEventListener("click", () => {
    const next = !isSwitchChecked(btn);
    setSwitchState(btn, next);
    onToggle(next);
  });
  const bindRange = (input, out, fmt, onCommit, onInput) => {
    input.addEventListener("pointerdown", () => { isInteracting = true; });
    input.addEventListener("input", () => {
      const v = Number(input.value);
      out.textContent = fmt(v);
      onInput?.(v);
    });
    input.addEventListener("change", () => { isInteracting = false; onCommit(Number(input.value)); });
  };
  const clearStuckInteraction = () => { if (!fontPicker && !dragging) isInteracting = false; };
  window.addEventListener("pointerup", clearStuckInteraction, { passive: true });
  window.addEventListener("pointercancel", clearStuckInteraction, { passive: true });
  window.addEventListener("blur", clearStuckInteraction);

  for (const tab of el.tabs) tab.addEventListener("click", () => switchTab(tab.dataset.tab));

  // 真·热重载：清除缓存并强制重新注入壁纸与所有功能模块
  async function runForceReload(triggerBtn) {
    const isIcon = triggerBtn === el.btnRefresh;
    const oldText = triggerBtn?.textContent || "";
    if (el.btnRefresh) el.btnRefresh.classList.add("is-busy");
    if (el.btnForceReloadAll) { el.btnForceReloadAll.disabled = true; el.btnForceReloadAll.textContent = "热重载中…"; }
    try {
      setError("");
      const st = await requestJson("/api/refresh", "POST", { force: true });
      renderState(st);
      if (currentTab === "workbench") loadUsageCard().catch(() => {});
      if (currentTab === "system") loadSystemMaint().catch(() => {});
      if (st?.status?.connected) {
        showToast("已重新连接宿主并热重载全部启用的皮肤与模块");
      } else {
        setError(st?.status?.message || "暂未连接到 Antigravity 调试端口，请先使用「调试重启」");
      }
    } catch (err) {
      setError("热重载失败：" + err.message);
    } finally {
      if (el.btnRefresh) el.btnRefresh.classList.remove("is-busy");
      if (el.btnForceReloadAll) {
        el.btnForceReloadAll.disabled = false;
        el.btnForceReloadAll.textContent = isIcon ? "立即热重载" : (oldText || "立即热重载");
      }
    }
  }
  el.btnRefresh?.addEventListener("click", () => runForceReload(el.btnRefresh));
  el.btnForceReloadAll?.addEventListener("click", () => runForceReload(el.btnForceReloadAll));

  el.btnExportConfig.addEventListener("click", async () => {
    try {
      setError("");
      const data = await requestJson("/api/maomao/config/export", "GET");
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json" }));
      const a = mk("a"); a.href = url; a.download = "miaoyan-settings.json";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("已导出脱敏 JSON 配置（API Key 已清除）");
    } catch (err) { setError(err.message); }
  });
  el.btnImportConfig.addEventListener("click", () => el.inputImportConfig.click());
  el.inputImportConfig.addEventListener("change", async () => {
    const file = el.inputImportConfig.files?.[0];
    el.inputImportConfig.value = "";
    if (!file) return;
    try {
      setError("");
      const parsed = JSON.parse(await file.text());
      renderState(await requestJson("/api/settings", "POST", parsed?.settings && typeof parsed.settings === "object" ? parsed.settings : parsed));
      showToast("配置导入成功并已生效");
    } catch (err) { setError("导入配置失败：" + err.message); }
  });

  for (const btn of [el.btnRelaunchHost, el.btnRelaunchHostEnh]) {
    btn?.addEventListener("click", async () => {
      const oldText = btn.textContent;
      btn.disabled = true; btn.textContent = "正在重启…";
      try {
        setError("");
        const res = await requestJson("/api/relaunch-host", "POST", {});
        if (res && res.ok === false) {
          setError(res.error || "重启失败");
          btn.disabled = false; btn.textContent = oldText;
        } else {
          showToast(res?.message || "正在以调试模式重启 Antigravity，请稍候…");
          setTimeout(() => { btn.disabled = false; btn.textContent = oldText; }, 7500);
        }
      } catch (err) {
        setError(err.message);
        btn.disabled = false; btn.textContent = oldText;
      }
    });
  }

  bindSwitch(el.chkSkinEnabled, (v) => saveSettings({ enabled: v }));
  bindSwitch(el.chkVideoMuted, (v) => saveSettings({ videoMuted: v }));
  bindSwitch(el.chkVideoSmoothMode, (v) => saveSettings({ videoSmoothMode: v }));
  for (const btn of el.outputModeBtns) btn.addEventListener("click", () => saveSettings({ outputMode: btn.dataset.outputMode }));
  for (const btn of el.fitBtns) btn.addEventListener("click", () => saveSettings({ fit: btn.dataset.fit }));

  el.btnPickMedia.addEventListener("click", async () => {
    el.btnPickMedia.disabled = true;
    try { setError(""); const res = await requestJson("/api/pick-media", "POST", {}); if (res.state) renderState(res.state); }
    catch (err) { setError(err.message); }
    finally { el.btnPickMedia.disabled = false; }
  });
  el.btnSelectPreset.addEventListener("click", async () => {
    try { setError(""); renderState(await requestJson("/api/select-media", "POST", { mediaType: "preset" })); }
    catch (err) { setError(err.message); }
  });
  el.pathForm.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const target = el.inputMediaPath.value.trim();
    if (!target) return;
    try { setError(""); renderState(await requestJson("/api/select-media", "POST", { path: target })); }
    catch (err) { setError(err.message); }
  });
  el.btnVideoPause.addEventListener("click", () => saveSettings({ videoPaused: !latestState?.settings?.videoPaused }));
  el.selPlaybackRate.addEventListener("change", () => saveSettings({ videoPlaybackRate: Number(el.selPlaybackRate.value) }));
  el.btnResetCamera.addEventListener("click", () => saveSettings({ positionX: 50, positionY: 50, zoom: 1 }));

  for (const btn of el.chatWidthBtns) btn.addEventListener("click", () => saveSettings({ chatWidth: Number(btn.dataset.chatWidth) }));
  bindRange(el.rngChatWidth, el.valChatWidth, (v) => `${Math.round(v)}%`, (v) => saveSettings({ chatWidth: Math.round(v) }));
  for (const [input, key, fmt, output] of [
    [el.rngOpacity, "opacity", (v) => `${Math.round(v)}%`, el.valOpacity],
    [el.rngScrim, "scrim", (v) => `${Math.round(v)}%`, el.valScrim],
    [el.rngZoom, "zoom", (v) => `${Number(v).toFixed(2)}x`, el.valZoom],
  ]) {
    bindRange(
      input,
      output,
      fmt,
      // 拖动唯一暗幕遮罩时自动清零遗留 glass.veil，彻底消除两者互相覆盖的冲突
      (v) => saveSettings(key === "scrim" ? { scrim: v, glass: { veil: 0 } } : { [key]: v }),
      (v) => { if (latestState) { latestState.settings[key] = v; updatePreviewMedia(latestState); } }
    );
  }

  for (const btn of el.themeStyleBtns) btn.addEventListener("click", () => saveSettings({ glass: { themeStyle: btn.dataset.themeStyle } }));
  for (const btn of el.glassPresetBtns) {
    btn.addEventListener("click", () => {
      const shape = GLASS_PRESETS[btn.dataset.glassPreset];
      if (shape) saveSettings({ glass: { regions: Object.fromEntries(Object.entries(shape).map(([k, [fill, blur]]) => [k, { fill, blur }])) } });
    });
  }
  bindRange(el.rngGlassRadius, el.valGlassRadius, (v) => v + "px", (v) => saveSettings({ glass: { radius: v } }), (v) => {
    document.documentElement.style.setProperty("--ss-radius", v + "px");
  });
  for (const btn of el.fontDarkBtns) btn.addEventListener("click", () => { closeFontPicker(); saveSettings({ font: { darkSeparate: btn.dataset.darkSep === "true" } }); });

  for (const btn of el.featureToggles) bindSwitch(btn, (v) => saveSettings(buildFeaturePatch(btn.dataset.fkey, v)));
  for (const btn of el.featureOptionBtns) btn.addEventListener("click", () => saveSettings(buildFeaturePatch(btn.dataset.fopt, btn.dataset.val)));

  for (const btn of el.usageRangeBtns) {
    btn.addEventListener("click", () => {
      currentUsageRange = btn.dataset.usageRange;
      for (const b of el.usageRangeBtns) b.classList.toggle("active", b === btn);
      loadUsageCard();
    });
  }
  el.btnRefreshUsage.addEventListener("click", () => loadUsageCard());

  for (const [input, out, key] of [
    [el.rngPetScale, el.valPetScale, "scale"],
    [el.rngPetOpacity, el.valPetOpacity, "opacity"],
    [el.rngPetVolume, el.valPetVolume, "volume"],
  ]) {
    bindRange(input, out, (v) => v + "%", (v) => saveSettings({ features: { embeddedPet: { [key]: v } } }));
  }
  el.selPetSoundPack.addEventListener("change", () => saveSettings({ features: { embeddedPet: { soundPack: el.selPetSoundPack.value } } }));
  el.btnPokePet.addEventListener("click", async () => {
    try {
      setError("");
      const res = await requestJson("/api/maomao/pet-poke", "POST", { kind: "random" });
      if (res.ok) showToast(res.line ? `猫猫说：「${res.line}」` : "已戳一下内置猫娘～");
      else setError(res.error || "内置猫娘尚未挂载到宿主窗口");
    } catch (err) { setError(err.message); }
  });

  el.btnSaveThoughtCfg.addEventListener("click", () => {
    saveSettings({
      features: {
        workbench: {
          thoughtEndpoint: el.inputThoughtEndpoint.value.trim(),
          thoughtModel: el.inputThoughtModel.value.trim(),
          thoughtApiKey: el.inputThoughtApiKey.value.trim(),
        },
      },
    });
    showToast("思考翻译端点配置已保存");
  });
  el.btnEnsureDebugPort.addEventListener("click", async () => {
    try {
      setError("");
      const res = await requestJson("/api/maomao/system/ensure-debug-port", "POST", {});
      el.debugPortStatus.textContent = res.message || (res.ok ? "快捷方式已修复" : "修复未完成");
      if (res.ok) { showToast("快捷方式调试参数校验/修复完成"); loadSystemMaint(); }
      else setError(res.error || res.message || "快捷方式修复失败");
    } catch (err) { setError(err.message); }
  });
  el.btnScanArchive.addEventListener("click", async () => {
    try {
      setError("");
      const res = await requestJson("/api/maomao/archive/scan", "GET");
      scannedArchivableIds = (Array.isArray(res.items) ? res.items : []).map((x) => x.id).filter(Boolean);
      el.btnRunArchive.disabled = !scannedArchivableIds.length;
      el.archiveSummary.textContent = scannedArchivableIds.length
        ? `发现 ${scannedArchivableIds.length} 个隐藏子代理轨迹（约 ${formatBytes(res.totalBytes || 0)}），点击右侧无损归档`
        : "当前没有需要归档的隐藏子代理轨迹";
    } catch (err) { setError(err.message); }
  });
  el.btnRunArchive.addEventListener("click", async () => {
    if (!scannedArchivableIds.length) return;
    try {
      setError("");
      const res = await requestJson("/api/maomao/archive/run", "POST", { ids: scannedArchivableIds });
      if (res.ok === false) setError(res.message || res.error || "归档被阻止");
      else {
        scannedArchivableIds = []; el.btnRunArchive.disabled = true;
        showToast(res.message || `已无损归档 ${res.archivedCount || 0} 个子代理轨迹`);
        loadSystemMaint();
      }
    } catch (err) { setError(err.message); }
  });
  el.btnApplyGomemlimit.addEventListener("click", async () => {
    try {
      setError("");
      const res = await requestJson("/api/maomao/system/gomemlimit", "POST", { preset: el.selGomemlimit.value });
      if (res.ok === false) setError(res.error || "设置失败");
      else { showToast(res.message || "GOMEMLIMIT 设置已更新"); loadSystemMaint(); }
    } catch (err) { setError(err.message); }
  });
  el.btnStopLegacyWidget.addEventListener("click", async () => {
    try {
      setError("");
      const res = await requestJson("/api/widget", "POST", { action: "quit" });
      if (res.state) renderState(res.state);
      showToast("已发送关闭遗留独立挂件信号");
      setTimeout(fetchState, 900);
    } catch (err) { setError(err.message); }
  });
  el.pluginVersionPill?.addEventListener("click", () => {
    switchTab("system");
    el.pluginUpdateCard?.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  const runI18nReload = async (syncRemote) => {
    const btn = syncRemote ? el.btnSyncReloadI18n : el.btnReloadI18n, oldText = btn?.textContent || "";
    if (btn) { btn.disabled = true; btn.textContent = syncRemote ? "同步重载中…" : "重载中…"; }
    try {
      setError("");
      const res = await requestJson("/api/i18n/reload", "POST", { syncRemote, forceReinject: true });
      if (res.state) renderState(res.state);
      if (res.ok === false) {
        setError(res.error || "汉化重载未执行");
      } else if (syncRemote && !res.remoteSynced && res.syncMessage) {
        setError(`远程词典同步未成功（${res.syncMessage}），已使用本地词典完成重载`);
      } else if (!res.hostReloaded) {
        setError("宿主窗口尚未连接，未能重新注入汉化模块");
      } else {
        showToast(`汉化已强制重载（覆盖词条 ${res.overrideCount || 0} 条${res.swarmFramesReloaded ? `，Swarm 面板 ${res.swarmFramesReloaded} 个` : ""}）`);
      }
    } catch (err) { setError("汉化重载失败：" + err.message); }
    finally { if (btn) { btn.disabled = false; btn.textContent = oldText; } }
  };
  el.btnReloadI18n?.addEventListener("click", () => runI18nReload(false));
  el.btnSyncReloadI18n?.addEventListener("click", () => runI18nReload(true));

  el.btnCheckUpdate?.addEventListener("click", async () => {
    const oldText = el.btnCheckUpdate.textContent;
    el.btnCheckUpdate.disabled = true; el.btnCheckUpdate.textContent = "检测中…";
    try {
      setError("");
      const res = await requestJson("/api/update/check?force=1", "GET");
      renderUpdateStatus(res);
      if (res.ok && res.hasUpdate) showToast(`发现新版本 v${String(res.latestVersion).replace(/^v/i, "")}`);
      else if (res.ok) showToast("当前已是最新版本");
      else setError(res.error || "检查更新失败");
    } catch (err) { setError("检查更新失败：" + err.message); }
    finally { el.btnCheckUpdate.disabled = false; el.btnCheckUpdate.textContent = oldText; }
  });
  el.btnApplyUpdate?.addEventListener("click", async () => {
    el.btnApplyUpdate.disabled = true; el.btnApplyUpdate.textContent = "下载安装中…";
    try {
      setError("");
      const res = await requestJson("/api/update/apply", "POST", {});
      if (res.updateStatus) renderUpdateStatus(res.updateStatus);
      if (res.ok === false) setError(res.error || "更新失败");
      else { showToast(`更新至 v${String(res.toVersion || "").replace(/^v/i, "")} 成功，正在自动重载插件…`); setTimeout(fetchState, 2200); }
    } catch (err) { setError("更新失败：" + err.message); }
    finally { el.btnApplyUpdate.disabled = false; }
  });

  // 预览图焦点拖拽
  el.previewStage.addEventListener("pointerdown", (ev) => {
    if (!latestState) return;
    isInteracting = true;
    el.previewStage.setPointerCapture(ev.pointerId);
    dragging = { startX: ev.clientX, startY: ev.clientY, baseX: latestState.settings.positionX, baseY: latestState.settings.positionY };
  });
  el.previewStage.addEventListener("pointermove", (ev) => {
    if (!dragging || !latestState) return;
    const rect = el.previewStage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    latestState.settings.positionX = Math.max(0, Math.min(100, dragging.baseX - ((ev.clientX - dragging.startX) / rect.width) * 100));
    latestState.settings.positionY = Math.max(0, Math.min(100, dragging.baseY - ((ev.clientY - dragging.startY) / rect.height) * 100));
    updatePreviewMedia(latestState);
  });
  const endDrag = () => {
    if (!dragging || !latestState) return;
    dragging = null; isInteracting = false;
    saveSettings({
      positionX: Math.round(latestState.settings.positionX * 10) / 10,
      positionY: Math.round(latestState.settings.positionY * 10) / 10,
    });
  };
  el.previewStage.addEventListener("pointerup", endDrag);
  el.previewStage.addEventListener("pointercancel", endDrag);

  // 实时响应宿主 theme-change postMessage 与系统亮暗切换
  const resyncSurface = () => syncPanelOwnTheme(latestState?.settings || {}, latestState);
  window.addEventListener("message", (ev) => { if (ev.data?.type === "theme-change") setTimeout(resyncSurface, 0); });
  try { window.matchMedia?.("(prefers-color-scheme: dark)")?.addEventListener?.("change", resyncSurface); } catch {}
  try { new MutationObserver(resyncSurface).observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] }); } catch {}

  resyncSurface();
  fetchState();
  window.addEventListener("focus", () => { if (!dragging && !isInteracting) fetchState(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !dragging && !isInteracting) fetchState(); });
  setInterval(() => {
    if (!document.hidden && !dragging && !isInteracting) {
      fetchState();
      if (currentTab === "workbench") loadUsageCard();
    }
  }, 4000);
})();
