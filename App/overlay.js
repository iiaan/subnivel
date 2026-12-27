(() => {
"use strict";
if (window.__subnivel) return; window.__subnivel = true;
const ask = (op, text = "") => webkit.messageHandlers.app.postMessage({ op, text });

/* ---------- Ajustes ---------- */
const S = { lvl: 2, mode: "auto", big: false, box: false, fill: false, on: true, known: [] };
try { Object.assign(S, JSON.parse(localStorage.getItem("subnivel") || "{}")); } catch {}
const save = () => { try { localStorage.setItem("subnivel", JSON.stringify(S)); } catch {} };

/* ---------- Palabras ---------- */
const norm = w => w.toLowerCase().replace(/[’‘]/g, "'").replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "");
const rank = new Map("__FREQ__".split(" ").map((w, i) => [w, i]));
const IRR = {};
"be am is are was were been being;have has had having;do does did done;go goes went gone;get got gotten;take took taken;make made;come came;give gave given;throw threw thrown;break broke broken;bring brought;catch caught;run ran;show showed shown;find found;hang hung;hold held;put putting;set setting;cut cutting;stand stood;drink drank drunk;spill spilt;bite bit bitten;kick kicked;ring rang rung;sleep slept;think thought;hit hitting;lay laid;tell told;know knew known;keep kept;leave left;deal dealt;pick picked;swing swung;beat beaten"
  .split(";").forEach(r => { const [b, ...f] = r.split(" "); f.forEach(x => IRR[x] = b); });
// Posibles formas base de una palabra: "figured" → "figure", "figur"
function bases(w) {
  const o = [w]; if (IRR[w]) o.push(IRR[w]);
  if (/ies$/.test(w)) o.push(w.slice(0, -3) + "y");
  if (/ied$/.test(w)) o.push(w.slice(0, -3) + "y");
  if (/es$/.test(w)) o.push(w.slice(0, -2));
  if (/[^s]s$/.test(w)) o.push(w.slice(0, -1));
  for (const e of ["ed", "ing", "er", "est", "ly"]) if (w.endsWith(e) && w.length > e.length + 2) {
    const r = w.slice(0, -e.length); o.push(r, r + "e"); if (/(.)\1$/.test(r)) o.push(r.slice(0, -1));
  }
  if (/in'$/.test(w)) o.push(w.slice(0, -1) + "g");
  if (/'s$/.test(w)) o.push(w.slice(0, -2));
  return o;
}
const DICT = new Map();
"__DICT__".split("\n").filter(Boolean).forEach(l => {
  const [en, es, lvl, note] = l.split("|"), p = en.toLowerCase().split(" "), e = { en, es, lvl: +lvl, note, p };
  (DICT.get(p[0]) || DICT.set(p[0], []).get(p[0])).push(e);
});
for (const a of DICT.values()) a.sort((x, y) => y.p.length - x.p.length);
// Nivel 0: frase entera en español. En los demás, a partir de qué rareza se traduce y cuántas cosas por línea.
const RARE = { 0: 1e9, 1: 250, 2: 2500, 3: 10000 }, MAX = { 0: 0, 1: 3, 2: 2, 3: 2 };

// Parte una frase en trozos: expresiones del diccionario o palabras sueltas.
function parse(text) {
  const toks = text.split(/\s+/).filter(Boolean), out = [];
  for (let i = 0; i < toks.length;) {
    const w = norm(toks[i]); let hit = null;
    for (const b of new Set(w ? bases(w) : [])) {
      for (const e of DICT.get(b) || []) {
        // Las siglas (SAT, IRS) solo cuentan en mayúsculas; "sat" es el pasado de "sit".
        if (/^(sat|ged|gpa|dea|irs|dmv)$/.test(e.en) && !/[A-Z]{3}/.test(toks[i])) continue;
        // Las formas irregulares de nivel fácil solo valen si coinciden tal cual.
        if (e.p.length === 1 && b !== w && e.lvl === 1) continue;
        if (e.p.every((q, j) => { const t = norm(toks[i + j] || ""); return t && (q === "_" || bases(t).includes(q)) && (j === e.p.length - 1 || !/[.?!,]$/.test(toks[i + j])); })
          && (!hit || e.p.length > hit.p.length)) hit = e;
      }
    }
    const n = hit ? hit.p.length : 1, raw = toks.slice(i, i + n).join(" ");
    const c = { raw, k: hit ? hit.en : w, es: hit?.es, note: hit?.note, score: 0 };
    if (hit) c.score = hit.lvl >= S.lvl ? hit.lvl * 1e5 + n : 0;
    else if (w.length > 2 && /^[a-z'-]+$/.test(w)) {
      const r = Math.min(...bases(w).map(b => rank.get(b) ?? 1e6)), name = /^[^a-z]*[A-Z]/.test(toks[i]);
      // Las mayúsculas suelen ser nombres propios: no se traducen solas.
      if (r > RARE[S.lvl] && !name) c.score = Math.min(r, 9e4);
    }
    out.push(c); i += n;
  }
  // Primero las más difíciles, sin pasar del máximo del nivel.
  out.filter(c => c.score && !S.known.includes(c.k)).sort((a, b) => b.score - a.score).slice(0, MAX[S.lvl]).forEach(c => c.show = true);
  return out;
}
window.__subnivelParse = parse;

const cache = new Map();
async function tr(text) {
  if (!cache.has(text)) { const p = ask("tr", text); cache.set(text, p); p.catch(() => cache.delete(text)); }
  return cache.get(text);
}

/* ---------- Capa de subtítulos ---------- */
const host = document.createElement("div"); host.id = "subnivel-host";
host.style.cssText = "position:fixed;inset:0;z-index:2147483647;pointer-events:none";
const root = host.attachShadow({ mode: "closed" });
const css = new CSSStyleSheet();
css.replaceSync(`
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none}
:host{font:500 max(2.6vh,15px)/1.35 -apple-system,Helvetica,Arial,sans-serif;color:#fff}
[hidden]{display:none!important}p{margin:0}
button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;pointer-events:auto;touch-action:manipulation}
#low{position:absolute;left:0;right:0;bottom:max(5vh,env(safe-area-inset-bottom));display:flex;flex-direction:column;align-items:center;padding:0 max(4vw,env(safe-area-inset-right)) 0 max(4vw,env(safe-area-inset-left));transition:bottom .15s}
#low.up{bottom:21vh}
#sub{display:flex;flex-direction:column;align-items:center;font-size:clamp(20px,6.2vh,54px)}#sub.big{font-size:clamp(24px,7.6vh,66px)}
.ln{display:flex;flex-wrap:wrap;justify-content:center;align-items:flex-start}
.ln button{padding:.1em .13em;line-height:1.18;text-shadow:0 0 3px #000,0 0 3px #000,0 1px 4px #000,0 0 10px #000b}
.box .ln button{background:#000;text-shadow:none}
.ln i{font-style:normal}.t i{text-decoration:underline;text-decoration-color:#ffe27a;text-decoration-thickness:2px;text-underline-offset:.16em}
.ln span{display:block;color:#ffe27a;font-size:.76em;line-height:1.2;min-height:1.2em}
.full{color:#ffe27a;font-size:.86em;line-height:1.22;min-height:1.22em;text-align:center;max-width:34em;text-shadow:0 0 3px #000,0 0 3px #000,0 1px 4px #000,0 0 10px #000b}.box .full{background:#000;text-shadow:none}
.sel i{background:#fff;color:#000;text-shadow:none;border-radius:4px}
.b{background:#fff;color:#111;font-weight:700;border-radius:8px;padding:.5em 1em;min-height:44px}.b.a{background:#ffffff30;color:#fff}
#card{pointer-events:auto;background:#10191af2;border-radius:12px;padding:.8em 1.1em;margin-bottom:.6em;max-width:min(100%,640px);display:flex;flex-wrap:wrap;align-items:center;gap:.6em 1.2em}
#card div{flex:1 1 220px}.en{font-weight:800;font-size:1.2em}.es{color:#ffe27a;font-weight:700;font-size:1.2em}.n{color:#cfd6d5;font-size:.9em}nav{display:flex;gap:.5em;flex-wrap:wrap}
#tools{position:absolute;top:max(14vh,env(safe-area-inset-top));right:max(3vw,env(safe-area-inset-right));display:flex;flex-direction:column;align-items:flex-end;gap:.5em}
#tools button{background:#000b;border-radius:22px;padding:.5em 1em;min-height:44px;font-weight:700}
#wait{position:absolute;left:50%;top:45%;transform:translate(-50%,-50%);background:#000c;border-radius:22px;padding:.6em 1.2em;font-weight:700}
#set{pointer-events:auto;position:absolute;inset:0 0 0 auto;width:min(100%,max(46vw,340px));background:#14292c;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:1em max(1.2em,env(safe-area-inset-right)) 2em 1.2em}
#set h3{font-size:1em;margin:1em 0 .4em}.seg{display:flex;background:#081416;border-radius:10px;padding:3px}.seg button{flex:1;min-height:44px;border-radius:8px;font-weight:700}.seg .y{background:#fff;color:#111}
.sw{display:flex;justify-content:space-between;align-items:center;width:100%;min-height:46px;text-align:left}.sw b{color:#9fb4b2}.sw.y b{color:#ffe27a}
#known{display:flex;flex-wrap:wrap;gap:.5em}#known button{background:#ffffff1f;border-radius:20px;padding:.4em 1em;min-height:40px}
#log{white-space:pre-wrap;word-break:break-word;font:13px/1.4 ui-monospace,monospace;color:#cfd6d5;margin:.6em 0}`);
root.adoptedStyleSheets = [css];
root.innerHTML = `<div id="tools" hidden><button id="gear">Subtítulos</button><button id="full">Frase en español</button><button id="fix">Vídeo parado</button></div>
<p id="wait" hidden>Retomando donde lo dejaste…</p>
<div id="low"><section id="card" hidden></section><div id="sub" lang="en"></div></div><aside id="set" hidden></aside>`;
const $ = i => root.getElementById(i);
// Los toques en nuestra capa no deben llegar al reproductor.
for (const e of ["click", "pointerdown", "pointerup", "mousedown", "mouseup", "touchstart", "touchend", "dblclick"]) host.addEventListener(e, x => x.stopPropagation());

const video = () => [...document.querySelectorAll("video")].sort((a, b) => b.clientWidth - a.clientWidth)[0];
const watching = () => /\/watch\//.test(location.pathname);
let cur = "", chunks = [], sel = null, resume = false, hide = 0, frozen = false;

function draw() {
  $("sub").className = (S.big ? "big " : "") + (S.box ? "box" : "");
  $("sub").replaceChildren(...chunks.map((line, a) => {
    const d = document.createElement("div"); d.className = "ln";
    line.forEach((c, b) => {
      const x = document.createElement("button"), i = document.createElement("i"); i.textContent = c.raw; x.append(i);
      x.className = (c.show ? "t " : "") + (sel === c ? "sel" : "");
      if (c.show && S.mode === "auto") {
        const s = document.createElement("span"); s.lang = "es"; s.textContent = c.es || ""; x.append(s);
        if (!c.es) tr(c.k).then(v => { s.textContent = c.es = v; }).catch(() => {});
      }
      x.onclick = () => pick(c); d.append(x);
    });
    return d;
  }));
  if (S.lvl === 0 && S.mode === "auto" && cur) {
    const p = document.createElement("p"), t = cur.replace(/\n/g, " "); p.className = "full"; p.lang = "es"; $("sub").append(p);
    tr(t).then(v => { p.textContent = v; }).catch(() => {});
  }
}
function setText(t) { cur = t; chunks = t ? t.split("\n").map(parse) : []; draw(); }

function card(en, es, note, known) {
  const c = $("card"); c.hidden = false; c.replaceChildren();
  const d = document.createElement("div"), n = document.createElement("nav");
  for (const [k, v] of [["en", en], ["es", es], ["n", note]]) if (v) { const p = document.createElement("p"); p.className = k; p.textContent = v; d.append(p); }
  const go = document.createElement("button"); go.className = "b"; go.textContent = "Seguir"; go.onclick = () => close(true); n.append(go);
  if (known) { const b = document.createElement("button"), is = S.known.includes(known); b.className = "b a"; b.textContent = is ? "Volver a traducirla" : "Ya me la sé";
    b.onclick = () => { S.known = is ? S.known.filter(x => x !== known) : [...S.known, known]; save(); close(true); }; n.append(b); }
  c.append(d, n);
}
function stop() { const v = video(); if (!frozen) resume = !!v && !v.paused; frozen = true; v?.pause(); }
function close(play) { sel = null; frozen = false; $("card").hidden = true; if (play && resume) video()?.play().catch(() => {}); setText(read()); }
async function pick(c) {
  stop(); sel = c; draw(); const en = c.raw.replace(/[.,?!]+$/, "");
  card(en, c.es || "Traduciendo…", c.note, c.k);
  if (!c.es) { try { c.es = await tr(c.k); } catch (e) { c.err = "No se pudo traducir: " + (e.message || e); } if (sel === c) card(en, c.es || c.err, c.note, c.k); }
}
async function sentence() {
  if (!cur) return; stop(); const t = cur.replace(/\n/g, " "), me = sel = {}; card("", "Traduciendo…");
  let r; try { r = await tr(t); } catch (e) { r = "No se pudo traducir: " + (e.message || e); } if (sel === me) card("", r);
}

/* ---------- Lectura del subtítulo que pinta la web ---------- */
const BOX = ".player-timedtext";
const sheet = new CSSStyleSheet(); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
function look() { sheet.replaceSync((S.on ? `${BOX}{opacity:0!important}` : "") + (S.fill ? "video{object-fit:cover!important}" : "")); host.style.display = ""; }
function read() {
  if (!S.on || !watching()) return "";
  const out = [];
  for (const c of document.querySelectorAll(BOX + " .player-timedtext-text-container")) {
    let s = ""; (function walk(n) { if (n.nodeType === 3) s += n.data; else if (n.nodeName === "BR") s += "\n"; else n.childNodes.forEach(walk); })(c);
    s = s.replace(/[^\S\n]+/g, " ").trim(); if (s && !out.includes(s)) out.push(s);
  }
  return out.join("\n");
}
let queued = false;
function check() { queued = false; if (!host.isConnected) document.documentElement.append(host); if (!frozen) { const t = read(); if (t !== cur) setText(t); } }
new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(check); } }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });

/* ---------- Volver del segundo plano ---------- */
// iOS le quita al vídeo el descodificador al salir de la app y la imagen se queda congelada
// aunque el tiempo avance. Lo fiable es volver a abrir el capítulo en el mismo segundo.
let away = null;
function moment() { const v = video(); return v ? { t: Math.floor(v.currentTime), paused: frozen ? !resume : v.paused } : null; }
function recover(m) {
  if (!m || !watching()) return;
  try { sessionStorage.setItem("subnivel-back", JSON.stringify({ paused: m.paused, at: Date.now() })); } catch {}
  $("wait").hidden = false;
  location.replace(location.pathname + (m.t > 5 ? "?t=" + (m.t - 2) : ""));
}
window.__subnivelApp = e => {
  if (e === "bg") { away = watching() ? moment() : null; if (away) video().pause(); }
  if (e === "fg" && away) { const m = away; away = null; recover(m); }
};
(() => {
  let b; try { b = JSON.parse(sessionStorage.getItem("subnivel-back")); sessionStorage.removeItem("subnivel-back"); } catch {}
  if (!b || Date.now() - b.at > 60000 || !watching()) return;
  $("wait").hidden = false;
  const done = () => { $("wait").hidden = true; document.removeEventListener("playing", on, true); };
  // Si estaba en pausa al salir, se queda en pausa al volver.
  const on = e => { done(); if (b.paused) setTimeout(() => e.target.pause(), 250); };
  document.addEventListener("playing", on, true); setTimeout(done, 20000);
})();

/* ---------- Botones y ajustes ---------- */
function wake() { $("tools").hidden = false; $("low").classList.toggle("up", watching()); $("full").hidden = $("fix").hidden = !watching(); clearTimeout(hide); hide = setTimeout(() => { $("tools").hidden = true; $("low").classList.remove("up"); }, 4000); }
document.addEventListener("pointerdown", e => { if (e.target === host) return; if (frozen) close(false); $("set").hidden = true; wake(); }, true);
$("gear").onclick = () => settings(); $("full").onclick = () => sentence();
$("fix").onclick = () => recover(moment());

// Prueba si el iPhone acepta el vídeo protegido (FairPlay) dentro de la app.
let drm = "sin probar";
(async () => {
  try {
    await navigator.requestMediaKeySystemAccess("com.apple.fps", [{ initDataTypes: ["cenc", "sinf", "skd"], videoCapabilities: [{ contentType: 'video/mp4; codecs="avc1.640028"' }] }]);
    drm = "sí";
  } catch (e) { drm = "no (" + (e.name || e) + ")"; }
})();
function info() {
  const v = video(), e = v?.error;
  return [`Versión: ${"__VERSION__"}`, `Página: ${location.pathname}`, `Compatibilidad: ${"__COMPAT__" === true ? "sí" : "no"}`, `MediaSource: ${"MediaSource" in window}`, `ManagedMediaSource: ${"ManagedMediaSource" in window}`,
    `FairPlay: ${drm}`,
    `EME: ${"requestMediaKeySystemAccess" in navigator} / WebKit: ${"WebKitMediaKeys" in window}`, `Vídeo: ${v ? `estado ${v.readyState}, ${v.videoWidth}x${v.videoHeight}, pausa ${v.paused}` : "no hay"}`,
    `Error del vídeo: ${e ? e.code + " " + e.message : "ninguno"}`, `Subtítulo de la web: ${document.querySelector(BOX) ? "encontrado" : "no encontrado"}`,
    `Mensaje: ${(document.querySelector("[data-uia*=error],.error-page,.nfp-fatal-error")?.innerText || "ninguno").slice(0, 300)}`, `iOS: ${navigator.userAgent.slice(0, 90)}`].join("\n");
}
function settings() {
  const a = $("set"); a.hidden = false; a.replaceChildren();
  const add = (tag, cls, txt, fn, to = a) => { const x = document.createElement(tag); x.className = cls; x.textContent = txt; if (fn) x.onclick = fn; to.append(x); return x; };
  const done = () => { save(); look(); if (!frozen) setText(read()); settings(); };
  add("button", "b", "Listo", () => { a.hidden = true; });
  const seg = (title, key, opts) => { add("h3", "", title); const d = add("div", "seg", ""); for (const [v, n] of opts) add("button", S[key] === v ? "y" : "", n, () => { S[key] = v; done(); }, d); };
  seg("Nivel", "lvl", [[0, "Desde cero"], [1, "Fácil"], [2, "Medio"], [3, "Difícil"]]);
  add("p", "n", ["La frase entera en español debajo.", "Hasta 3 traducciones por línea, también palabras básicas.", "Hasta 2 por línea: expresiones y palabras menos comunes.", "Hasta 2 por línea: solo jerga y palabras raras."][S.lvl]).style.marginTop = ".5em";
  seg("Traducción", "mode", [["auto", "Automática"], ["tap", "Al tocar"]]);
  add("p", "n", "Pon el audio y los subtítulos en inglés en el menú del vídeo.").style.marginTop = ".6em";
  for (const [k, n] of [["on", "Subtítulos con traducción"], ["big", "Letra grande"], ["box", "Fondo negro"], ["fill", "Llenar la pantalla (recorta bordes)"]]) {
    const b = add("button", "sw" + (S[k] ? " y" : ""), n, () => { S[k] = !S[k]; done(); }); add("b", "", S[k] ? "Sí" : "No", null, b); }
  add("h3", "", "Palabras que ya te sabes"); const kn = document.createElement("div"); kn.id = "known"; a.append(kn);
  if (!S.known.length) add("p", "n", "Ninguna todavía.", null, kn);
  S.known.forEach(k => add("button", "", k + " ×", () => { S.known = S.known.filter(x => x !== k); done(); }, kn));
  add("h3", "", "Si el vídeo no se ve");
  const nav = document.createElement("nav"); a.append(nav);
  add("button", "b a", "Volver al inicio", () => ask("home"), nav);
  add("button", "b a", "__COMPAT__" === true ? "Quitar compatibilidad" : "Modo compatibilidad", () => ask("compat"), nav);
  const cp = add("button", "b a", "Copiar diagnóstico", () => ask("copy", info()).then(() => { cp.textContent = "Copiado"; }), nav);
  const log = add("p", "", info()); log.id = "log";
}
look(); check(); wake(); ask("ready").catch(() => {});
})();
