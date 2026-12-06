"use strict";

/**
 * Pure MIT clean-room Composer Working Beam (WebGL2/WebGL1/Canvas2D SDF rounded-rect orbit glow)
 * + Remaining Quota Clockwise Border Halo with automatic cross-fade & strict 0fps idle hibernation.
 */
function installComposerBeam(config) {
  const KEY = "__agyMaomaoComposerBeam", REV = 3, STYLE_ID = "agy-maomao-composer-beam-style";
  const PAD = 3, CORE_LINE_WIDTH = 1.5, OUTER_HALO_PX = 2.2;

  const RGB_SPECTRUM_STOPS = [
    [0.08, 0.90, 0.96, 1.0], [0.26, 0.56, 1.0, 1.0], [0.62, 0.42, 1.0, 1.0], [0.95, 0.34, 0.86, 1.0],
    [1.0, 0.42, 0.44, 1.0], [0.99, 0.80, 0.24, 1.0], [0.20, 0.88, 0.62, 1.0],
  ];
  const VALID_PALETTES = {
    "star-neko": RGB_SPECTRUM_STOPS,
    gemini: [[0.26, 0.52, 0.96, 1.0], [0.61, 0.45, 0.80, 1.0], [0.92, 0.26, 0.21, 1.0], [0.98, 0.74, 0.02, 1.0], [0.20, 0.66, 0.33, 1.0]],
    aurora: [[0.18, 0.90, 0.65, 1.0], [0.15, 0.74, 0.97, 1.0], [0.39, 0.40, 0.95, 1.0], [0.85, 0.27, 0.94, 1.0]],
    prism: RGB_SPECTRUM_STOPS,
    neon: [[0.0, 0.85, 1.0, 1.0], [0.30, 0.42, 1.0, 1.0], [0.84, 0.20, 1.0, 1.0], [1.0, 0.20, 0.60, 1.0]],
  };
  const QUOTA_PALETTES = {
    ok: [[0.05, 0.62, 0.52, 0.55], [0.06, 0.73, 0.51, 1.0], [0.20, 0.83, 0.60, 1.0], [0.06, 0.73, 0.51, 0.55]],
    warning: [[0.85, 0.47, 0.02, 0.55], [0.96, 0.62, 0.04, 1.0], [0.98, 0.75, 0.14, 1.0], [0.96, 0.62, 0.04, 0.55]],
    critical: [[0.86, 0.15, 0.15, 0.55], [0.94, 0.27, 0.27, 1.0], [0.97, 0.44, 0.44, 1.0], [0.94, 0.27, 0.27, 0.55]],
  };

  const VERT_SRC = "attribute vec2 a_pos;void main(){gl_Position=vec4(a_pos,0.0,1.0);}";
  const FRAG_SRC = `precision highp float;
const float PI=3.14159265359;const float TAU=6.28318530718;
uniform vec2 u_res;uniform float u_dpr;uniform vec2 u_size;uniform float u_pad;uniform float u_radius;
uniform float u_phase;uniform float u_fade;uniform float u_dark;uniform float u_rgb_mode;
uniform vec4 u_colors[8];uniform int u_count;
float sdRoundedRect(vec2 p,vec2 hs,float r){vec2 q=abs(p)-(hs-r);return length(max(q,vec2(0.0)))+min(max(q.x,q.y),0.0)-r;}
float perimeterT(vec2 p,vec2 hs,float r){
  vec2 ih=max(hs-r,vec2(0.0));float q=0.5*PI*r;float L=4.0*ih.x+4.0*ih.y+4.0*q;vec2 ap=abs(p);float s=0.0;
  float b1=ih.y+q+2.0*ih.x;float b2=b1+q;float b3=b2+2.0*ih.y;float b4=b3+q+2.0*ih.x;
  if(ap.x>ih.x&&ap.y>ih.y){vec2 v=ap-ih;float a=atan(v.y,v.x);
    if(p.x>=0.0&&p.y>=0.0)s=ih.y+r*a;else if(p.x<0.0&&p.y>=0.0)s=b1+r*(0.5*PI-a);else if(p.x<0.0)s=b3+r*a;else s=b4+r*(0.5*PI-a);
  }else if((hs.x-ap.x)<(hs.y-ap.y)){s=p.x>=0.0?(p.y>=0.0?p.y:L+p.y):(b2+(ih.y-p.y));}
  else{s=p.y>=0.0?(ih.y+q+(ih.x-p.x)):(b3+q+(p.x+ih.x));}
  return fract(s/max(L,0.001));
}
vec4 pickColor(int i){if(i<=0)return u_colors[0];if(i==1)return u_colors[1];if(i==2)return u_colors[2];if(i==3)return u_colors[3];if(i==4)return u_colors[4];if(i==5)return u_colors[5];if(i==6)return u_colors[6];return u_colors[7];}
vec4 sampleGrad(float t){if(u_count<=1)return u_colors[0];float x=fract(t)*float(u_count-1);int idx=int(floor(x));if(idx>u_count-2)idx=u_count-2;return mix(pickColor(idx),pickColor(idx+1),x-float(idx));}
vec3 rgbSpectrum(float t, float darkMode){vec3 sh=vec3(0.0,0.333333,0.666667);return mix(clamp(0.43+0.48*cos(TAU*(fract(t)+sh)),0.0,1.0),clamp(0.55+0.45*cos(TAU*(fract(t)+sh)),0.0,1.0),darkMode);}
void main(){
  if(u_fade<=0.001){gl_FragColor=vec4(0.0);return;}
  vec2 pos=vec2(gl_FragCoord.x,u_res.y-gl_FragCoord.y)/u_dpr;vec2 hs=u_size*0.5;float r=min(u_radius,min(hs.x,hs.y));
  vec2 p=pos-(vec2(u_pad)+hs);float sd=sdRoundedRect(p,hs,r);
  if(abs(sd)>3.0||sd>2.6||sd<-2.2){gl_FragColor=vec4(0.0);return;}
  float pt=perimeterT(p,hs,r);float hp=fract(pt-u_phase);float sdb=sd+0.45;
  float core=1.0-smoothstep(0.42,0.88,abs(sdb));
  float outerHalo=mix(0.28,0.34,u_dark)*exp(-max(0.0,sdb)/1.05)*(1.0-smoothstep(0.0,2.2,max(0.0,sdb)));
  float innerAA=0.10*exp(-max(0.0,-sdb)/0.55)*(1.0-smoothstep(0.0,1.2,max(0.0,-sdb)));
  float c1=pow(0.5+0.5*cos(TAU*(pt-u_phase)),2.2);float c2=0.35*pow(0.5+0.5*cos(TAU*(pt-u_phase+0.5)),2.6);
  float wave=clamp(mix(0.52,0.42,u_dark)+mix(0.48,0.58,u_dark)*c1+0.20*c2,0.0,1.0);
  vec4 pc=sampleGrad(hp);vec3 rgb=mix(pc.rgb,rgbSpectrum(hp,u_dark),u_rgb_mode);
  rgb=mix(rgb,vec3(1.0),0.16*u_dark*core*c1);
  float alpha=clamp((core*mix(1.22,1.08,u_dark)+outerHalo+innerAA)*wave*mix(pc.a,1.0,u_rgb_mode)*u_fade,0.0,1.0);
  if(alpha<=0.001){gl_FragColor=vec4(0.0);return;}
  gl_FragColor=vec4(rgb*alpha,alpha);
}`;

  function normalizeConfig(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const sub = src.composerBeam && typeof src.composerBeam === "object" ? src.composerBeam : src;
    const rawPal = String(sub.palette || "star-neko");
    return {
      owner: typeof src.owner === "string" && src.owner ? src.owner : "antigravity-star-suite",
      enabled: Boolean(sub.enabled),
      palette: rawPal === "quota" || VALID_PALETTES[rawPal] ? rawPal : "star-neko",
      quotaHalo: Boolean(sub.quotaHalo),
      quotaWindow: sub.quotaWindow === "5h" || sub.quotaWindow === "weekly" ? sub.quotaWindow : "auto",
      preview: Boolean(sub.preview),
      sidecarBaseUrl: typeof src.sidecarBaseUrl === "string" ? src.sidecarBaseUrl.replace(/\/+$/, "") : "",
      sidecarToken: typeof src.sidecarToken === "string" ? src.sidecarToken : "",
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

  let active = true, manualWorking = null, quotaState = null;
  let observer = null, themeAttrObs = null, scanTimer = 0, quotaTimer = 0;
  let cachedDark = true, lastSurfaceMode = "", reducedMotion = false, gradSeq = 0;
  const instances = new Map(), winListeners = [];
  const addListener = (t, type, fn, opts) => { if (t?.addEventListener) { t.addEventListener(type, fn, opts); winListeners.push([t, type, fn, opts]); } };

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
  const detectIsGlass = () => { try { return Boolean(document.documentElement?.classList?.contains?.("agy-dream-active-v2") || document.getElementById?.("agy-dream-wallpaper-v2")); } catch { return false; } };
  const detectSurfaceMode = () => { const d = detectHostDark(), g = detectIsGlass(); cachedDark = d; return g ? (d ? "glass-dark" : "glass-light") : (d ? "dark" : "light"); };

  try {
    const mq = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    reducedMotion = Boolean(mq?.matches);
    if (mq?.addEventListener) addListener(mq, "change", (e) => { reducedMotion = Boolean(e?.matches); });
  } catch {}
  lastSurfaceMode = detectSurfaceMode();

  const BEAM_CSS = `.maomao-beam-root{position:absolute;pointer-events:none;z-index:4;border-radius:inherit;box-sizing:border-box;}
.maomao-beam-canvas{position:absolute;inset:-${PAD}px;width:calc(100% + ${PAD * 2}px);height:calc(100% + ${PAD * 2}px);display:block;pointer-events:none;}
.maomao-quota-halo-svg{position:absolute;inset:-5px;width:calc(100% + 10px);height:calc(100% + 10px);overflow:visible;pointer-events:none;transition:opacity 320ms cubic-bezier(.22,1,.36,1);}
.maomao-quota-halo-svg[data-dimmed="true"]{opacity:0;}
.maomao-quota-halo-glow{opacity:.28;filter:blur(2.6px);transition:stroke-dasharray 440ms cubic-bezier(.22,1,.36,1),stroke-dashoffset 440ms cubic-bezier(.22,1,.36,1);}
.maomao-quota-halo-stroke{opacity:.88;transition:stroke-dasharray 440ms cubic-bezier(.22,1,.36,1),stroke-dashoffset 440ms cubic-bezier(.22,1,.36,1);}`;

  // Guarded single-write stylesheet injection (eliminates 12.5Hz full-page style invalidations!)
  function ensureStyle() {
    const head = document.head || document.documentElement;
    if (!head) return;
    let style = document.getElementById?.(STYLE_ID) || head.querySelector?.("#" + STYLE_ID);
    if (style && style.textContent === BEAM_CSS) return;
    if (!style) { style = document.createElement("style"); style.id = STYLE_ID; head.appendChild(style); }
    style.textContent = BEAM_CSS;
  }

  function detectWorking(card) {
    if (cfg.preview) return true;
    if (typeof manualWorking === "boolean") return manualWorking;
    try {
      const stopBtn = (card?.closest?.(".surface-composer") || card || document).querySelector?.('button[data-testid*="stop"], button[data-testid*="cancel"], button[aria-label*="Stop"], button[aria-label*="Cancel"], button[aria-label*="停止"], [data-status="running"]');
      if (stopBtn && !stopBtn.disabled && stopBtn.getAttribute?.("aria-hidden") !== "true") return true;
      if (window.__agyMaomaoTelemetryBar?.getState?.()?.working === true) return true;
    } catch {}
    return false;
  }

  const normalizeFraction = (v) => { const n = Number(v); return !Number.isFinite(n) ? null : Math.max(0, Math.min(1, n > 0 && n < 1 ? n : n / 100)); };

  function resolveQuotaFromGroups(groups, modelLabel) {
    if (!Array.isArray(groups) || !groups.length) return null;
    const lbl = String(modelLabel || "").toLowerCase();
    const matchRe = /claude|gpt/.test(lbl) ? /claude|gpt/i : /flash/.test(lbl) ? /flash/i : /gemini|pro|neon|carbon|hydrogen|orchestrator/.test(lbl) ? /gemini/i : null;
    const matched = (matchRe && groups.find((g) => matchRe.test((g.id || "") + " " + (g.name || "")))) || groups[0];
    if (!matched?.windows) return null;
    const w5 = matched.windows["5h"] ? normalizeFraction(matched.windows["5h"].remaining) : null;
    const ww = matched.windows.weekly ? normalizeFraction(matched.windows.weekly.remaining) : null;
    let chosen = null, win = "5h";
    if (cfg.quotaWindow === "5h") { chosen = w5 ?? ww; win = w5 != null ? "5h" : "weekly"; }
    else if (cfg.quotaWindow === "weekly") { chosen = ww ?? w5; win = ww != null ? "weekly" : "5h"; }
    else if (w5 != null && ww != null) { if (ww < w5) { chosen = ww; win = "weekly"; } else { chosen = w5; win = "5h"; } }
    else if (w5 != null) { chosen = w5; win = "5h"; } else if (ww != null) { chosen = ww; win = "weekly"; }
    if (chosen == null) return null;
    const pct = chosen * 100;
    return { fraction: chosen, percent: pct, window: win, tone: pct < 20 ? "critical" : pct < 50 ? "warning" : "ok", groupName: matched.name || "" };
  }

  function currentQuotaInfo(card) {
    if (quotaState && Number.isFinite(quotaState.fraction)) return quotaState;
    try {
      const tel = window.__agyMaomaoTelemetryBar?.getState?.();
      const groups = tel?.data?.quota?.groups || tel?.quota?.groups;
      if (Array.isArray(groups) && groups.length) return resolveQuotaFromGroups(groups, card?.querySelector?.('[data-testid="model-selector-trigger"]')?.textContent || tel?.data?.model || "");
    } catch {}
    return null;
  }

  function initWebGl(canvas) {
    if (!canvas || typeof canvas.getContext !== "function") return null;
    let gl = null;
    try {
      const opts = { alpha: true, antialias: false, premultipliedAlpha: true, depth: false, stencil: false, preserveDrawingBuffer: false };
      gl = canvas.getContext("webgl2", opts) || canvas.getContext("webgl", opts);
    } catch { return null; }
    if (!gl || typeof gl.createShader !== "function") return null;
    const compile = (type, src) => {
      const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { gl.deleteShader(sh); return null; }
      return sh;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT_SRC), fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) { if (vs) gl.deleteShader(vs); if (fs) gl.deleteShader(fs); return null; }
    const prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl.deleteProgram(prog); return null; }
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(prog);
    const u = (n) => gl.getUniformLocation(prog, n);
    return { gl, prog, buf, loc: { res: u("u_res"), dpr: u("u_dpr"), size: u("u_size"), pad: u("u_pad"), radius: u("u_radius"), phase: u("u_phase"), fade: u("u_fade"), dark: u("u_dark"), rgbMode: u("u_rgb_mode"), colors: u("u_colors[0]"), count: u("u_count") } };
  }

  function roundedRectPathD(w, h, r, pad) {
    const ins = 0.5, rad = Math.max(4, Math.min(r, (w - 1) / 2, (h - 1) / 2));
    const l = pad + ins, t = pad + ins, rt = pad + w - ins, b = pad + h - ins;
    return `M ${l + rad} ${t} H ${rt - rad} A ${rad} ${rad} 0 0 1 ${rt} ${t + rad} V ${b - rad} A ${rad} ${rad} 0 0 1 ${rt - rad} ${b} H ${l + rad} A ${rad} ${rad} 0 0 1 ${l} ${b - rad} V ${t + rad} A ${rad} ${rad} 0 0 1 ${l + rad} ${t}`;
  }

  function sampleRgbSpectrumCss(t, alpha, dark) {
    const tau = Math.PI * 2, f = ((t % 1) + 1) % 1, base = dark ? 0.55 : 0.43, amp = dark ? 0.45 : 0.48;
    const ch = (s) => Math.round(Math.max(0, Math.min(1, base + amp * Math.cos(tau * (f + s)))) * 255);
    return `rgba(${ch(0)},${ch(0.333333)},${ch(0.666667)},${alpha.toFixed(3)})`;
  }

  function pointOnRoundedRect(s, w, h, r, ox, oy) {
    const ihx = Math.max(0, w - 2 * r), ihy = Math.max(0, h - 2 * r), q = Math.PI * r * 0.5, L = 2 * ihx + 2 * ihy + 4 * q, rr = Math.max(r, 0.001);
    let d = ((s % L) + L) % L;
    if (d < ihx) return [ox + r + d, oy]; d -= ihx;
    if (d < q) { const a = -Math.PI * 0.5 + d / rr; return [ox + w - r + Math.cos(a) * r, oy + r + Math.sin(a) * r]; } d -= q;
    if (d < ihy) return [ox + w, oy + r + d]; d -= ihy;
    if (d < q) { const a = d / rr; return [ox + w - r + Math.cos(a) * r, oy + h - r + Math.sin(a) * r]; } d -= q;
    if (d < ihx) return [ox + w - r - d, oy + h]; d -= ihx;
    if (d < q) { const a = Math.PI * 0.5 + d / rr; return [ox + r + Math.cos(a) * r, oy + h - r + Math.sin(a) * r]; } d -= q;
    if (d < ihy) return [ox, oy + h - r - d]; d -= ihy;
    const a = Math.PI + d / rr; return [ox + r + Math.cos(a) * r, oy + r + Math.sin(a) * r];
  }

  function drawCanvas2dBeam(ctx, box, phase, fade, colors, rgbMode, dark) {
    const dpr = Math.min(2, Math.max(1, Number(window.devicePixelRatio) || 1));
    ctx.save(); ctx.setTransform?.(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, box.w + PAD * 2, box.h + PAD * 2);
    if (fade <= 0.001) { ctx.restore(); return; }
    const x = PAD + 0.5, y = PAD + 0.5, w = Math.max(2, box.w - 1), h = Math.max(2, box.h - 1);
    const r = Math.max(4, Math.min(box.r - 0.5, w * 0.5, h * 0.5));
    const perim = 2 * Math.max(0, w - 2 * r) + 2 * Math.max(0, h - 2 * r) + 2 * Math.PI * r, segs = 48;
    ctx.lineWidth = CORE_LINE_WIDTH; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.shadowBlur = OUTER_HALO_PX;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, p0 = pointOnRoundedRect(t0 * perim, w, h, r, x, y), p1 = pointOnRoundedRect(((i + 1.08) / segs) * perim, w, h, r, x, y);
      const crest = Math.pow(0.5 + 0.5 * Math.cos(Math.PI * 2 * (t0 - phase)), 2.0);
      const alpha = Math.min(1, ((dark ? 0.42 : 0.54) + (dark ? 0.58 : 0.46) * crest) * fade);
      let strokeCss;
      if (rgbMode >= 0.5) strokeCss = sampleRgbSpectrumCss(t0 - phase, alpha, dark);
      else {
        const c = colors[Math.floor(((((t0 - phase) % 1) + 1) % 1) * colors.length) % colors.length];
        strokeCss = `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${((c[3] ?? 1) * alpha).toFixed(3)})`;
      }
      ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]);
      ctx.strokeStyle = strokeCss; ctx.shadowColor = strokeCss; ctx.stroke();
    }
    ctx.restore();
  }

  function createCardInstance(card) {
    const wrapper = card.parentElement?.matches?.(".surface-composer") ? card.parentElement : null;
    const hostParent = wrapper || card;
    let savedPosition = null;
    try {
      if (typeof getComputedStyle === "function" && getComputedStyle(hostParent)?.position === "static") {
        savedPosition = hostParent.style.position || ""; hostParent.style.position = "relative";
      }
    } catch {}

    const root = document.createElement("div");
    root.className = "maomao-beam-root"; root.setAttribute("data-maomao-composer-beam", "1"); root.setAttribute("aria-hidden", "true");
    const canvas = document.createElement("canvas");
    canvas.className = "maomao-beam-canvas"; canvas.setAttribute("data-testid", "maomao-composer-working-beam");
    root.append(canvas);

    const svgNS = "http://www.w3.org/2000/svg";
    const mkSvg = (t, attrs) => {
      const el = typeof document.createElementNS === "function" ? document.createElementNS(svgNS, t) : document.createElement(t);
      for (const k of Object.keys(attrs)) el.setAttribute(k, attrs[k]);
      return el;
    };
    const gradId = "maomao-quota-grad-" + (++gradSeq);
    const haloSvg = mkSvg("svg", { class: "maomao-quota-halo-svg", "data-testid": "maomao-composer-quota-halo", fill: "none", "aria-hidden": "true" });
    haloSvg.style.display = "none";
    const defs = mkSvg("defs", {}), linGrad = mkSvg("linearGradient", { id: gradId, x1: "0%", y1: "0%", x2: "100%", y2: "100%" });
    const stop0 = mkSvg("stop", { offset: "0%" }), stop1 = mkSvg("stop", { offset: "55%" }), stop2 = mkSvg("stop", { offset: "100%" });
    linGrad.append(stop0, stop1, stop2); defs.append(linGrad);
    const glowPath = mkSvg("path", { class: "maomao-quota-halo-glow", pathLength: "100", stroke: `url(#${gradId})`, "stroke-width": "4.2", "stroke-linecap": "round" });
    const strokePath = mkSvg("path", { class: "maomao-quota-halo-stroke", pathLength: "100", stroke: `url(#${gradId})`, "stroke-width": "1.7", "stroke-linecap": "round" });
    haloSvg.append(defs, glowPath, strokePath); root.append(haloSvg); hostParent.append(root);

    const flatColors = new Float32Array(32);
    const inst = { card, hostParent, wrapper, savedPosition, root, canvas, haloSvg, box: { w: 0, h: 0, r: 19 }, phase: 0.25, fade: 0, raf: 0, lastTs: 0, lastDrawTs: 0, glState: null, glTried: false, ctx2d: null, ro: null, working: false };

    const onGlLost = (e) => { e?.preventDefault?.(); inst.glState = null; };
    const onGlRestored = () => { inst.glTried = false; };
    canvas.addEventListener?.("webglcontextlost", onGlLost);
    canvas.addEventListener?.("webglcontextrestored", onGlRestored);

    function syncGeometry() {
      const target = wrapper || card, rect = target.getBoundingClientRect?.();
      if (!rect || rect.width < 20 || rect.height < 20) return false;
      let radius = 20;
      try { const p = parseFloat(getComputedStyle?.(target)?.borderTopLeftRadius || getComputedStyle?.(target)?.borderRadius || ""); if (Number.isFinite(p) && p > 0) radius = p; } catch {}
      inst.box = { w: rect.width, h: rect.height, r: Math.max(4, Math.min(radius, rect.width * 0.5, rect.height * 0.5)) };
      root.style.inset = "0"; root.style.left = "0px"; root.style.top = "0px"; root.style.width = rect.width + "px"; root.style.height = rect.height + "px";
      return true;
    }

    function syncQuotaHalo(beamActive) {
      const q = cfg.quotaHalo ? currentQuotaInfo(card) : null;
      if (!cfg.quotaHalo || !q || inst.box.w < 20 || inst.box.h < 20) { haloSvg.style.display = "none"; return; }
      const pad = 5, pct = Math.max(0, Math.min(100, q.fraction * 100)), full = pct >= 99.8, empty = pct <= 0.4;
      const basePath = roundedRectPathD(inst.box.w, inst.box.h, inst.box.r, pad), d = full || empty ? basePath + " Z" : basePath;
      const stops = q.tone === "critical" ? ["#DC2626", "#EF4444", "#F87171"] : q.tone === "warning" ? ["#D97706", "#F59E0B", "#FBBF24"] : ["#0D9488", "#10B981", "#34D399"];
      stop0.setAttribute("stop-color", stops[0]); stop1.setAttribute("stop-color", stops[1]); stop2.setAttribute("stop-color", stops[2]);
      haloSvg.setAttribute("viewBox", `0 0 ${(inst.box.w + 10).toFixed(1)} ${(inst.box.h + 10).toFixed(1)}`);
      haloSvg.setAttribute("data-tone", q.tone); haloSvg.setAttribute("data-window", q.window || "5h"); haloSvg.setAttribute("data-percent", String(Math.round(pct)));
      if (beamActive) haloSvg.setAttribute("data-dimmed", "true"); else haloSvg.removeAttribute("data-dimmed");
      glowPath.setAttribute("d", d); strokePath.setAttribute("d", d);
      if (full) { glowPath.removeAttribute("stroke-dasharray"); glowPath.removeAttribute("stroke-dashoffset"); strokePath.removeAttribute("stroke-dasharray"); strokePath.removeAttribute("stroke-dashoffset"); }
      else if (empty) { glowPath.style.display = "none"; strokePath.setAttribute("stroke-dasharray", "4 4"); strokePath.removeAttribute("stroke-dashoffset"); }
      else { glowPath.style.display = ""; const dash = `${pct.toFixed(2)} 100`; glowPath.setAttribute("stroke-dasharray", dash); glowPath.setAttribute("stroke-dashoffset", "0"); strokePath.setAttribute("stroke-dasharray", dash); strokePath.setAttribute("stroke-dashoffset", "0"); }
      haloSvg.style.display = "";
    }

    const stopRaf = () => { if (inst.raf) { try { cancelAnimationFrame(inst.raf); } catch {} inst.raf = 0; } inst.lastTs = 0; inst.lastDrawTs = 0; };
    const clearCanvas = () => {
      if (inst.glState) { try { inst.glState.gl.clearColor(0, 0, 0, 0); inst.glState.gl.clear(inst.glState.gl.COLOR_BUFFER_BIT); } catch {} }
      else if (inst.ctx2d) { try { inst.ctx2d.clearRect(0, 0, canvas.width, canvas.height); } catch {} }
    };

    function drawFrame(now) {
      inst.raf = 0;
      if (!active || !card.isConnected || document.hidden) { inst.lastTs = 0; return; }
      const ts = typeof now === "number" ? now : Date.now();
      const smoothCap = document.documentElement?.getAttribute?.("data-agy-smooth-video") === "1";
      if (smoothCap && inst.lastDrawTs && ts - inst.lastDrawTs < 30 && inst.fade > 0.05 && inst.fade < 0.99) {
        if (typeof requestAnimationFrame === "function") inst.raf = requestAnimationFrame(drawFrame);
        return;
      }
      const dt = inst.lastTs ? Math.min(0.05, Math.max(0.001, (ts - inst.lastTs) / 1000)) : 0.016;
      inst.lastTs = ts; inst.lastDrawTs = ts;

      const wantBeam = cfg.enabled && inst.working;
      inst.fade = wantBeam ? Math.min(1, inst.fade + dt / 0.42) : Math.max(0, inst.fade - dt / 0.48);
      if (!reducedMotion) inst.phase = (inst.phase + dt / (inst.working && !cfg.preview ? 2.15 : 3.0)) % 1;

      const dpr = Math.min(2, Math.max(1, Number(window.devicePixelRatio) || 1));
      const pxW = Math.max(1, Math.round((inst.box.w + PAD * 2) * dpr)), pxH = Math.max(1, Math.round((inst.box.h + PAD * 2) * dpr));
      if (canvas.width !== pxW || canvas.height !== pxH) { canvas.width = pxW; canvas.height = pxH; }
      if (inst.fade <= 0.001) { clearCanvas(); canvas.setAttribute("data-active", "false"); inst.lastTs = 0; return; }

      canvas.setAttribute("data-active", "true"); canvas.setAttribute("data-palette", cfg.palette);
      if (!inst.glTried) {
        inst.glTried = true; inst.glState = initWebGl(canvas);
        if (!inst.glState && typeof canvas.getContext === "function") inst.ctx2d = canvas.getContext("2d");
      }

      const q = currentQuotaInfo(card);
      const colors = cfg.palette === "quota" ? (QUOTA_PALETTES[q?.tone] || QUOTA_PALETTES.ok) : (VALID_PALETTES[cfg.palette] || VALID_PALETTES["star-neko"]);
      const rgbMode = cfg.palette === "quota" ? 0.0 : cfg.palette === "star-neko" || cfg.palette === "prism" ? 1.0 : 0.72;
      const easedFade = inst.fade * inst.fade * (3 - 2 * inst.fade);

      if (inst.glState) {
        const { gl, prog, loc } = inst.glState, count = Math.min(8, colors.length);
        gl.viewport(0, 0, pxW, pxH); gl.useProgram(prog);
        for (let i = 0; i < count; i++) {
          flatColors[i * 4] = colors[i][0]; flatColors[i * 4 + 1] = colors[i][1];
          flatColors[i * 4 + 2] = colors[i][2]; flatColors[i * 4 + 3] = colors[i][3] ?? 1;
        }
        gl.uniform2f(loc.res, pxW, pxH); gl.uniform1f(loc.dpr, dpr); gl.uniform2f(loc.size, inst.box.w, inst.box.h);
        gl.uniform1f(loc.pad, PAD); gl.uniform1f(loc.radius, Math.max(4, Math.min(inst.box.r, inst.box.w * 0.5, inst.box.h * 0.5)));
        gl.uniform1f(loc.phase, inst.phase); gl.uniform1f(loc.fade, easedFade); gl.uniform1f(loc.dark, cachedDark ? 1.0 : 0.0);
        if (loc.rgbMode) gl.uniform1f(loc.rgbMode, rgbMode);
        gl.uniform4fv(loc.colors, flatColors); gl.uniform1i(loc.count, count);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      } else if (inst.ctx2d) {
        drawCanvas2dBeam(inst.ctx2d, inst.box, inst.phase, easedFade, colors, rgbMode, cachedDark);
      }

      if ((wantBeam ? (!reducedMotion || inst.fade < 1) : inst.fade > 0.001) && typeof requestAnimationFrame === "function") inst.raf = requestAnimationFrame(drawFrame);
      else inst.lastTs = 0;
    }

    function sync() {
      if (!syncGeometry()) return;
      cachedDark = detectHostDark();
      inst.working = detectWorking(card);
      const beamActive = Boolean(cfg.enabled && inst.working);
      canvas.setAttribute("data-palette", cfg.palette);
      canvas.setAttribute("data-active", beamActive ? "true" : "false");
      syncQuotaHalo(beamActive);
      if (beamActive || inst.fade > 0.001) {
        if (!inst.raf && !document.hidden && typeof requestAnimationFrame === "function") { inst.lastTs = 0; inst.raf = requestAnimationFrame(drawFrame); }
      } else { stopRaf(); clearCanvas(); }
    }

    if (typeof ResizeObserver === "function") {
      inst.ro = new ResizeObserver(sync);
      try { inst.ro.observe(wrapper || card); if (wrapper) inst.ro.observe(card); } catch {}
    }
    inst.sync = sync; inst.stopRaf = stopRaf;
    inst.destroy = () => {
      stopRaf(); try { inst.ro?.disconnect(); } catch {} inst.ro = null;
      canvas.removeEventListener?.("webglcontextlost", onGlLost);
      canvas.removeEventListener?.("webglcontextrestored", onGlRestored);
      if (inst.glState) {
        try { const { gl, prog, buf } = inst.glState; gl.deleteBuffer(buf); gl.deleteProgram(prog); gl.getExtension?.("WEBGL_lose_context")?.loseContext?.(); } catch {}
        inst.glState = null;
      }
      inst.ctx2d = null; root.remove();
      if (savedPosition !== null) try { hostParent.style.position = savedPosition; } catch {}
    };
    sync();
    return inst;
  }

  function unmountAll() { for (const [card, inst] of instances.entries()) { try { inst.destroy(); } catch {} instances.delete(card); } }

  function scanCards() {
    if (!active) return;
    if (!cfg.enabled && !cfg.quotaHalo) { unmountAll(); return; }
    ensureStyle();
    for (const [card, inst] of instances.entries()) if (!card.isConnected) { try { inst.destroy(); } catch {} instances.delete(card); }
    for (const card of document.querySelectorAll?.(".surface-composer-card") || []) {
      if (!card) continue;
      let inst = instances.get(card);
      if (!inst) { inst = createCardInstance(card); instances.set(card, inst); } else inst.sync();
    }
  }

  const SKIP_MUT_SEL = '[data-lexical-editor="true"], [contenteditable="true"], textarea, input, [data-testid="agent-response"], .monaco-editor, .cm-editor, .xterm, [data-agy-maomao-ui], [data-maomao-composer-beam]';
  const scheduleScan = () => { if (active && !scanTimer) scanTimer = setTimeout(() => { scanTimer = 0; scanCards(); }, 80); };

  async function pollQuotaFallback() {
    if (!active || document.hidden || (!cfg.quotaHalo && cfg.palette !== "quota")) return;
    if (window.__agyMaomaoTelemetryBar?.getState?.()?.data?.quota?.groups?.length || !cfg.sidecarBaseUrl || typeof fetch !== "function") return;
    try {
      const res = await fetch(`${cfg.sidecarBaseUrl}/api/maomao/telemetry?token=${encodeURIComponent(cfg.sidecarToken)}`);
      if (!res?.ok) return;
      const data = await res.json(), resolved = resolveQuotaFromGroups(data?.quota?.groups || data?.groups, data?.model || "");
      if (resolved) { quotaState = resolved; scanCards(); }
    } catch {}
  }
  function syncQuotaTimer() {
    if (quotaTimer) { clearInterval(quotaTimer); quotaTimer = 0; }
    if (active && (cfg.quotaHalo || cfg.palette === "quota")) { pollQuotaFallback(); quotaTimer = setInterval(pollQuotaFallback, 15000); }
  }

  if (typeof MutationObserver === "function") {
    observer = new MutationObserver((records) => {
      if (!active || !Array.isArray(records) || !records.length) return;
      for (let i = 0; i < records.length; i++) {
        const t = records[i]?.target, el = t?.nodeType === 3 ? t.parentElement : t;
        if (!el || typeof el.closest !== "function" || !el.closest(SKIP_MUT_SEL)) { scheduleScan(); return; }
      }
    });
    try { observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled", "data-status", "aria-label"] }); } catch {}
    themeAttrObs = new MutationObserver(() => {
      if (!active || (!cfg.enabled && !cfg.quotaHalo)) return;
      const next = detectSurfaceMode();
      if (next === lastSurfaceMode) return;
      lastSurfaceMode = next; scanCards();
    });
    try {
      if (document.documentElement) themeAttrObs.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
      if (document.body) themeAttrObs.observe(document.body, { attributes: true, attributeFilter: ["class", "data-theme"] });
    } catch {}
  }

  addListener(document, "visibilitychange", () => {
    if (document.hidden) for (const inst of instances.values()) inst.stopRaf();
    else scanCards();
  });

  function update(nextConfig) {
    cfg = normalizeConfig(nextConfig);
    if (!cfg.enabled && !cfg.quotaHalo) {
      unmountAll(); if (quotaTimer) { clearInterval(quotaTimer); quotaTimer = 0; }
      document.getElementById?.(STYLE_ID)?.remove?.(); return status();
    }
    ensureStyle(); scanCards(); syncQuotaTimer(); return status();
  }
  function setWorking(flag) { manualWorking = typeof flag === "boolean" ? flag : null; scanCards(); return status(); }
  function setQuota(info) {
    if (!info) quotaState = null;
    else if (Array.isArray(info.groups)) quotaState = resolveQuotaFromGroups(info.groups, info.model || "");
    else {
      const frac = normalizeFraction(info.fraction ?? info.remaining ?? info.percent);
      if (frac != null) { const pct = frac * 100; quotaState = { fraction: frac, percent: pct, window: info.window || "5h", tone: pct < 20 ? "critical" : pct < 50 ? "warning" : "ok" }; }
    }
    scanCards(); return status();
  }
  function destroy() {
    active = false;
    if (scanTimer) { clearTimeout(scanTimer); scanTimer = 0; }
    if (quotaTimer) { clearInterval(quotaTimer); quotaTimer = 0; }
    try { observer?.disconnect(); } catch {} observer = null;
    try { themeAttrObs?.disconnect(); } catch {} themeAttrObs = null;
    for (const [t, type, fn, opts] of winListeners) try { t.removeEventListener(type, fn, opts); } catch {}
    winListeners.length = 0; unmountAll();
    document.getElementById?.(STYLE_ID)?.remove?.();
    delete window[KEY]; return { removed: true };
  }
  function status() {
    let activeRafs = 0, workingAny = false;
    for (const inst of instances.values()) { if (inst.raf) activeRafs++; if (inst.working) workingAny = true; }
    return {
      applied: active, rev: REV, owner: cfg.owner, enabled: cfg.enabled, palette: cfg.palette, quotaHalo: cfg.quotaHalo,
      mountedCards: instances.size, working: workingAny, activeRafs, coreLineWidth: CORE_LINE_WIDTH, outerHaloPx: OUTER_HALO_PX,
      rgbSpectrum: cfg.palette !== "quota", surfaceMode: detectSurfaceMode(), palettes: [...Object.keys(VALID_PALETTES), "quota"],
    };
  }

  if (cfg.enabled || cfg.quotaHalo) { ensureStyle(); scanCards(); syncQuotaTimer(); }
  const handle = { rev: REV, owner: cfg.owner, lastSeen: Date.now(), touch() { handle.lastSeen = Date.now(); return true; }, update, destroy, status, setWorking, setQuota, rescan: scanCards };
  window[KEY] = handle;
  return status();
}

module.exports = { COMPOSER_BEAM_REV: 3, installComposerBeam };
