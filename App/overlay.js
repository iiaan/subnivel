(() => {
"use strict";
if (window.__subnivel) return;
const ask = (op, text = "", more) => webkit.messageHandlers.app.postMessage({ op, text, ...more });

/* ---------- Ajustes ---------- */
const S = { lvl: 2, mode: "auto", big: false, box: false, fill: false, on: true, ai: true, known: [] };
try { Object.assign(S, JSON.parse(localStorage.getItem("subnivel") || "{}")); } catch {}
const save = () => { try { localStorage.setItem("subnivel", JSON.stringify(S)); } catch {} };

/* ---------- Palabras ---------- */
const norm = w => w.toLowerCase().replace(/[’‘]/g, "'").replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "");
const rank = new Map("__FREQ__".split(" ").map((w, i) => [w, i]));
const IRR = {};
"be am is are was were been being;have has had having;do does did done;go goes went gone;get got gotten;take took taken;make made;come came;give gave given;throw threw thrown;break broke broken;bring brought;catch caught;run ran;show showed shown;find found;hang hung;hold held;put putting;set setting;cut cutting;stand stood;drink drank drunk;spill spilt;bite bit bitten;kick kicked;ring rang rung;sleep slept;think thought;hit hitting;lay laid;eat ate eaten;say said;see saw seen;feel felt;lose lost;meet met;hear heard;write wrote written;speak spoke spoken;forget forgot forgotten;choose chose chosen;steal stole stolen;spend spent;mean meant;become became;buy bought;teach taught;sit sat;send sent;pay paid;sell sold;win won;wear wore worn;drive drove driven;fall fell fallen;fly flew flown;grow grew grown;ride rode ridden;rise rose risen;shoot shot;sing sang sung;swear swore sworn;wake woke woken;build built;fight fought;feed fed;lead led;lend lent;light lit;shake shook shaken;shut shutting;sink sank sunk;stick stuck;strike struck;tear tore torn;understand understood;hide hid hidden;freeze froze frozen;draw drew drawn;blow blew blown;begin began begun;child children;man men;woman women;person people;foot feet;tooth teeth;wife wives;life lives;tell told;know knew known;keep kept;leave left;deal dealt;pick picked;swing swung;beat beaten"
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
const DICT = new Map(), VOC = new Map(), FORM = new Map();
{
  const [exprs, rest = ""] = "__DICT__".split("\n#VOCABULARIO\n"), [voc, forms = ""] = rest.split("\n#FORMAS\n");
  exprs.split("\n").filter(Boolean).forEach(l => {
    const [en, es, lvl, note] = l.split("|"), p = en.toLowerCase().split(" "), e = { en, es, lvl: +lvl, note, p };
    (DICT.get(p[0]) || DICT.set(p[0], []).get(p[0])).push(e);
  });
  for (const l of voc.split("\n")) { const i = l.indexOf(":"); if (i > 0) VOC.set(l.slice(0, i), l.slice(i + 1)); }
  const put = (f, l) => { const a = FORM.get(f); if (!a) FORM.set(f, [l]); else if (!a.includes(l)) a.push(l); };
  for (const l of forms.split("\n")) if (l) { const [w, n, f] = l.split(":"), pre = w.slice(0, +n); put(w, w); if (f) for (const x of f.split(",")) put(pre + x, w); }
}
for (const a of DICT.values()) a.sort((x, y) => y.p.length - x.p.length);
// Nivel 0: frase entera en español. En los demás, a partir de qué rareza se traduce y cuántas cosas por línea.
const RARE = { 0: 1e9, 1: 250, 2: 2500, 3: 10000 }, MAX = { 0: 0, 1: 3, 2: 2, 3: 2 };
// Expresiones con un solo significado posible: valen aunque la frase traducida lo diga de otra forma.
const SURE = new Set("dmv irs ged gpa 401k sophomore freshman valedictorian potluck redneck hillbilly sorority frat homecoming prom jaywalking misdemeanor felony dibs douchebag badass wuss no-brainer downsizing severance micromanage yankee-swap".split(" "));
const sure = e => (e.p.length > 1 && e.lvl === 3) || SURE.has(e.en);

/* Sonidos y acotaciones: [PHONE RINGING]. Se traducen siempre enteros. */
const CUES = {};
`(tele)?phone (is )?ring(s|ing)?|suena el teléfono
cell ?phone (ring|buzz|vibrat)(s|es|ing)?|suena el móvil
(line|phone) (is )?(ringing|rings)|da tono
phone (beeps|chimes|buzzes|vibrates|buzzing|beeping)|suena el móvil
doorbell (rings|ringing|chimes)|suena el timbre
bell (rings|ringing|dings)|suena una campana
door opens|se abre la puerta
door closes|se cierra la puerta
door (opens and closes|opens, closes)|se abre y se cierra la puerta
door (slams|shuts)|portazo
door creaks|chirría la puerta
(knock(s|ing)?|knock(s|ing)? (on|at) (the )?door)|llaman a la puerta
(laughs|laughing|laughter)|risas
(both|all) (laugh|laughing)|se ríen
(chuckles|chuckling|giggles|giggling)|risita
(sighs|sighing)|suspira
(clears|clearing) throat|carraspea
(crying|sobbing|cries|sobs|weeping)|llora
sniff(s|les|ing|ling)|se sorbe la nariz
gasp(s|ing)|se queda sin aliento
(groans|groaning)|se queja
(grunts|grunting)|gruñe
scoffs|resopla con desprecio
(screams|screaming)|grita
(whispers|whispering)|susurra
cough(s|ing)|tose
(sneezes|sneezing)|estornuda
(yawns|yawning)|bosteza
(snores|snoring)|ronca
exhales|suelta el aire
inhales|coge aire
(applause|clapping)|aplausos
(cheering|cheers|cheers and applause|cheering and applause)|vítores
crowd cheering|el público vitorea
(indistinct|overlapping|background) (chatter|chattering|conversations?|talking)|conversaciones de fondo
(speaking|talking) indistinctly|habla sin que se entienda
mouthing( words)?|mueve los labios sin hablar
(music playing|♪+)|suena música
(upbeat|soft|gentle|dramatic|slow|rock|jazz|classical) music( playing| plays)?|suena música
theme (music|song)( playing| plays)?|sintonía
(keyboard (clacking|clicking)|typing)|teclea
(horn (honks|honking)|car horn honks)|pitan con el claxon
(dog barking|dog barks)|ladra un perro
(siren|sirens) wailing|suenan sirenas
(beeping|beeps)|pitidos
engine (starts|starting)|arranca un motor
tires (screech|screeching)|chirrían los neumáticos
car alarm (blaring|sounds)|suena la alarma de un coche
glass (breaks|breaking|shatters|shattering)|se rompen cristales
(gunshot|gunshots|gunfire)|disparos
footsteps( approaching)?|pasos
silence|silencio
on (the )?phone|por teléfono
on (tv|television)|en la tele
over (the )?(pa|intercom)|por megafonía
(in|speaking|speaks) spanish|en español
(in|speaking|speaks) french|en francés
(in|speaking|speaks) german|en alemán
(high-pitched|deep|normal|mocking) voice|cambia la voz
(sarcastically|sarcastic)|con sarcasmo
(quietly|softly)|en voz baja
(singing|sings)|canta
(imitates|imitating|mimics) .+|hace una imitación
beatboxing|hace ritmos con la boca
thud|golpe seco
crash|estruendo`.split("\n").forEach(l => { const i = l.lastIndexOf("|"); CUES[l.slice(0, i)] = l.slice(i + 1); });
const CUE = Object.entries(CUES).map(([r, es]) => [new RegExp("^(?:" + r + ")$"), es]);
function cueText(s) { return s.replace(/[[\]()♪*]/g, " ").replace(/\s+/g, " ").trim().replace(/[.!:]+$/, "").toLowerCase(); }
/* Nombres propios que también son palabras: Bandit, Creed, Holly. No se traducen.
   Se sacan del archivo de subtítulos: van con mayúscula en mitad de frase y nunca en minúscula. */
const NAMES = new Set("bandit creed holly sprinkles".split(" "));
const NOTNAME = new Set("i god lord jesus christ satan devil christmas easter thanksgiving halloween hanukkah internet bible earth heaven hell mom mommy mama dad daddy papa grandma grandpa nana aunt uncle doctor sir madam captain officer president king queen prince princess coach professor father mother sister brother honey sweetie boss monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december north south east west congress senate army navy state office company team party news times street avenue road park lake river city county beach island hotel bank".split(" "));
function learnNames(cues) {
  const solo = {}, low = {}, subj = {};
  for (const { t } of cues) for (const line of t.split("\n")) {
    const cue = line.match(/^[\[(]\s*([A-Za-z]+) ([a-z]+s|[A-Z]+S)\b/); if (cue) subj[cue[1].toLowerCase()] = 1;
    if (!/[a-z]/.test(line)) continue;
    const w = line.split(/\s+/);
    w.forEach((x, i) => {
      const n = norm(x).replace(/'s$/, ""); if (!/^[a-z]{3,}$/.test(n)) return;
      const up = /^[^A-Za-z]*[A-Z][a-z]/.test(x);
      if (!up) { low[n] = (low[n] || 0) + 1; return; }
      const prev = w[i - 1], next = w[i + 1];
      if (!prev || /[.?!:"“\])♪-]$/.test(prev)) return;                       // principio de frase: no dice nada
      if (/^[A-Z][a-z]/.test(prev) || (next && /^[A-Z][a-z]/.test(next) && !/[.?!,]$/.test(x))) return;   // "Party Planning Committee"
      solo[n] = (solo[n] || 0) + 1;
    });
  }
  let added = false;
  for (const n in solo) if (!low[n] && (solo[n] > 1 || subj[n]) && VOC.has(n) && !NOTNAME.has(n) && !/(ish|ese|ian|ean|ican)$/.test(n) && !NAMES.has(n)) { NAMES.add(n); added = true; }
  return added;
}
// Para que el traductor no los toque, se cambian por un nombre que no significa nada y luego se devuelven.
const MASK = ["Marlon", "Selma", "Dexter"];
async function trNames(text, cue) {
  const found = [...new Set((text.match(/[A-Za-z]+/g) || []).filter(w => NAMES.has(w.toLowerCase()) && (cue || /^[A-Z]/.test(w))))].slice(0, 3);
  if (!found.length) return polish(await tr(text), text);
  let t = text; found.forEach((w, i) => { t = t.replace(new RegExp("\\b" + w + "\\b", "g"), MASK[i]); });
  let es = await tr(t);
  if (!found.every((w, i) => es.includes(MASK[i]))) return polish(await tr(text), text);
  found.forEach((w, i) => { es = es.split(MASK[i]).join(w[0].toUpperCase() + w.slice(1).toLowerCase()); });
  return polish(es, text);
}
// Retoques de estilo: correcto pero que nadie dice.
const STYLE = [
  [/\bsurge\b|\brush\b/i, /\b(la|una|esa|esta) (oleada|ola|subida|ráfaga|avalancha|corriente)( repentina)? de (miedo|adrenalina|energía|emoción|euforia|poder|confianza)/gi, (m, a, b, c, d) => ({ la: "el", una: "un", esa: "ese", esta: "este" })[a.toLowerCase()] + " subidón de " + d],
  [/\bsurge\b|\brush\b/i, /\b(oleada|ola|subida|ráfaga|avalancha|corriente) de (miedo|adrenalina|energía|emoción|euforia|poder|confianza)/gi, "subidón de $2"],
];
function polish(es, en) { for (const [w, a, b] of STYLE) if (w.test(en)) es = es.replace(a, b); return es; }

const WHO = { man: "Un hombre", woman: "Una mujer", boy: "Un niño", girl: "Una niña", baby: "Un bebé", cat: "Un gato", kitten: "Un gatito", dog: "Un perro", crowd: "El público", audience: "El público" };
const DOES = { meows: "maúlla", meowing: "maúlla", purrs: "ronronea", purring: "ronronea", hisses: "bufa", hissing: "bufa", barks: "ladra", barking: "ladra", growls: "gruñe", whimpers: "gimotea", laughs: "se ríe", laughing: "se ríe", chuckles: "se ríe un poco", chuckling: "se ríe un poco", sighs: "suspira", sighing: "suspira", scoffs: "resopla con desprecio", groans: "se queja", groaning: "se queja", grunts: "gruñe", grunting: "gruñe", gasps: "se queda sin aliento", screams: "grita", screaming: "grita", whispers: "susurra", whispering: "susurra", coughs: "tose", coughing: "tose", exhales: "suelta el aire", "clears throat": "carraspea", sobs: "llora", sobbing: "llora", cries: "llora", crying: "llora", yawns: "bosteza", sneezes: "estornuda", snores: "ronca", snoring: "ronca", sniffles: "se sorbe la nariz", sings: "canta", singing: "canta" };
function cueKnown(s) {
  const find = t => CUE.find(([r]) => r.test(t))?.[1]; if (/^[♪\s]+$/.test(s)) return "suena música";
  const t = cueText(s), hit = find(t); if (hit) return hit;
  if (DOES[t]) return DOES[t];
  // "BANDIT MEOWS": quien va delante, sin artículo, es un nombre y se deja como está.
  const m = t.match(/^([a-z]+) (.+)$/), v = m && DOES[m[2]]; if (!v) return "";
  if (WHO[m[1]]) return WHO[m[1]] + " " + v;
  return /^(both|all|they|everyone|people|men|women|children|students|employees|others?)$/.test(m[1]) ? "" : m[1][0].toUpperCase() + m[1].slice(1) + " " + v;
}
// Línea entera en mayúsculas con varias palabras: acotación o cartel. "NO!" suelto no cuenta.
const allCaps = s => !/[a-z]/.test(s) && (s.match(/[A-Z]{2,}/g) || []).length >= 2;

// Traducir esto no ayuda a nadie.
const TRIVIAL = new Set("ok okay hi hello hey bye goodbye yes yeah yep yup nope nah no oh ah uh um hmm huh wow whoa ooh aw ugh gosh please thanks thank sir miss mister mrs hotel taxi radio video email internet pizza restaurant normal idea animal final total".split(" "));
const PARTICLE = /^(up|down|off|out|over|away|back|on|in|around|along|through|apart|together|ahead|aside|by|forward)$/;

// Parte un trozo de diálogo en expresiones del diccionario o palabras sueltas.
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
    // Verbo con partícula: "settle down" es una sola cosa, no "settle" y "down".
    let phr = "";
    if ((!hit || hit.p.length === 1) && i + 1 < toks.length && !/[.?!,;:]$/.test(toks[i]) && PARTICLE.test(norm(toks[i + 1]))) phr = bases(w).map(b => b + " " + norm(toks[i + 1])).find(k => VOC.has(k)) || "";
    let len = 2;   // también separado: "back me up"
    if (!phr && (!hit || hit.p.length === 1) && i + 2 < toks.length && /^(me|you|him|her|it|us|them|this|that)$/.test(norm(toks[i + 1])) && PARTICLE.test(norm(toks[i + 2])) && !/[.?!,;:]$/.test(toks[i] + toks[i + 1])) {
      phr = bases(w).map(b => b + " " + norm(toks[i + 2])).find(k => VOC.has(k)) || ""; len = 3;
    }
    if (phr) hit = null;
    const n = hit ? hit.p.length : phr ? len : 1, raw = toks.slice(i, i + n).join(" ");
    const c = { raw, k: hit ? hit.en : phr || w, w, phr, e: hit, note: hit?.note, score: 0, voc: [] };
    if (/^[A-Z][A-Z .'-]+:$/.test(toks[i])) { out.push(c); i++; c.raw = toks[i - 1]; c.e = null; c.label = true; continue; }   // MICHAEL:
    const keys = phr ? [phr] : hit && n > 1 ? [hit.en] : [...new Set(w ? bases(w) : [])];
    for (const k of keys) if (VOC.has(k)) c.voc.push(...VOC.get(k).split(","));
    if (/^(would|should|could|must|have|had|i've) (have|been)$/.test(c.k)) c.voc = [];   // auxiliares: solos no dicen nada
    else if (hit && !/\(/.test(hit.es)) for (const x of hit.es.toLowerCase().split(/[,;] */)) for (const l of n > 1 && x.includes(" ") ? [x.replace(/ /g, "_")] : FORM.get(x) || []) c.voc.push(l);
    if (hit) c.score = hit.lvl >= S.lvl ? hit.lvl * 1e5 + n : 0;
    else if (phr) c.score = S.lvl < 3 ? 8e4 : 0;
    else if (w.length > 2 && /^[a-z-]+$/.test(w) && !TRIVIAL.has(w) && !(NAMES.has(w.replace(/'s$/, "")) && /^[^a-z]*[A-Z]/.test(toks[i]))) {
      const r = Math.min(...bases(w).map(b => rank.get(b) ?? 1e6)), name = /^[^a-z]*[A-Z]/.test(toks[i]) && (i > 0 || r > 5000);
      // Las mayúsculas suelen ser nombres propios: no se traducen solas.
      if (r > RARE[S.lvl] && !name) c.score = Math.min(r, 9e4);
    }
    out.push(c); i += n;
  }
  return out;
}

/* ---------- Traducción con contexto ---------- */
// Nunca se traduce una palabra suelta. Se traduce la frase entera y, debajo de cada palabra, se pone
// solo lo que de verdad aparece en esa frase ("ring" → "suena"). Si no se puede confirmar, no se pone nada.
const lemmas = w => {
  let l = FORM.get(w); if (l) return l;
  const m = w.match(/^(.{2,}?)(?:me|te|se|nos|os)?(?:lo|la|los|las|le|les|me|te|se|nos|os)$/);
  if (m) { const s = m[1].normalize("NFD").replace(/([aeiou])\u0301/g, "$1").normalize("NFC"); l = FORM.get(m[1]) || FORM.get(s); }
  return l || [];
};
function align(parts, es) {
  const T = (es.match(/[\p{L}\p{N}]+/gu) || []).map(r => ({ r, l: lemmas(r.toLowerCase()) })), C = [], n = parts.length;
  parts.forEach((c, i) => {
    c.es = ""; if (c.label) return;
    c.voc.forEach((v, k) => {
      const p = v.split("_");
      for (let j = 0; j + p.length <= T.length; j++) {
        if (!p.every((x, q) => T[j + q].l.includes(x) || T[j + q].r.toLowerCase() === x)) continue;
        const far = Math.abs((i + .5) / n - (j + .5) / T.length);
        if (far > .6 && n > 5) continue;
        C.push({ c, j, m: p.length, cost: Math.min(k, 8) / 2 + far * 6 - (p.length - 1) * 2 });
      }
    });
  });
  const used = new Set(); C.sort((a, b) => a.cost - b.cost);
  for (const x of C) {
    const ids = Array.from({ length: x.m }, (_, q) => x.j + q);
    if (x.c.es || ids.some(q => used.has(q))) continue;
    ids.forEach(q => used.add(q)); const t = ids.map(q => T[q].r).join(" ");
    x.c.es = /^\p{Lu}{2,}$/u.test(t) ? t : t.toLowerCase();
  }
  for (const c of parts) {
    if (c.e && sure(c.e)) c.es = c.e.es;
    else if (norm(c.es) === c.w) c.es = "";      // se dice igual en los dos idiomas
  }
}
// Lee el subtítulo completo: separa acotaciones, personas que hablan y líneas.
function analyse(text) {
  const units = [], lines = text.split("\n").map(line => {
    const out = [];
    for (const s of allCaps(line.replace(/^[A-Z .'-]+:/, "")) ? [line] : line.split(/(\[[^\]]*\]?|\([^)]*\)?|♪[^♪]*♪?)/)) {
      if (!s.trim()) continue;
      if (/^[[(♪]/.test(s) || allCaps(s)) {
        const known = cueKnown(s), c = { raw: s.trim(), k: s.trim(), cue: true, es: known, score: 0, voc: [] };
        out.push(c); units.push({ cue: true, parts: [c], src: cueText(s), es: known });
      } else {
        const last = units[units.length - 1], fresh = !last || last.cue || /^\s*[-–—]/.test(s) || /^[A-Z][A-Z .'-]+:/.test(s.trim());
        const u = fresh ? { parts: [], src: "" } : last; if (fresh) units.push(u);
        const p = parse(s); u.parts.push(...p); out.push(...p);
        u.src = (u.src + " " + s.trim().replace(/^[-–—]\s*/, "").replace(/^[A-Z][A-Z .'-]+:\s*/, "")).trim();
      }
    }
    return out;
  });
  return { lines, units, key: text };
}
async function solve(a) {
  const g = AI.get(a.key);
  if (g) { regroup(a, g); choose(a); a.done = true; return a; }
  await Promise.all(a.units.map(async u => {
    if (!u.es && /\p{L}/u.test(u.src)) u.es = await trNames(u.src, u.cue);
    if (u.cue) u.parts[0].es = u.es || ""; else align(u.parts, u.es || "");
  }));
  choose(a); a.done = true; return a;
}
// Primero las más difíciles, sin pasar del máximo del nivel, y solo las confirmadas.
// Si falta por confirmar algo difícil, se enseña la frase entera: media ayuda confunde más.
function choose(a) {
  for (const u of a.units) {
    const p = u.cue || !S.lvl ? [] : u.parts.filter(c => c.score && !c.label && !S.known.includes(c.k) && !/\(/.test(c.e?.es || ""));
    u.full = !!u.es && (u.ai ? u.miss : p.some(c => !c.es));
    for (const c of u.parts) c.full = u.full;
  }
  for (const line of a.lines) {
    line.forEach(c => { c.show = !!c.cue && S.lvl > 0 && S.lvl < 3; });
    line.filter(c => c.score && c.es && !c.cue && !c.full && !S.known.includes(c.k)).sort((x, y) => y.score - x.score).slice(0, MAX[S.lvl]).forEach(c => c.show = true);
  }
}
/* ---------- Traducción con IA (opcional) ---------- */
// AI: texto del subtítulo → por cada parte { es, g: [[expresión, significado]] }. Lo rellena aiFill().
const AI = new Map();
function regroup(a, g) {
  let n = 0;
  for (const u of a.units) {
    const d = u.es && u.cue ? null : g[n++]; if (d) u.es = d.es;
    if (u.cue) { u.parts[0].es = u.es || ""; continue; }
    u.ai = true; const gl = (d && d.g || []).map(([en, es]) => ({ w: en.split(/\s+/).map(norm).filter(Boolean), es })).filter(x => x.w.length && x.es);
    const all = [];
    for (const line of a.lines) {
      if (!line.some(c => u.parts.includes(c))) continue;
      const one = line.flatMap(c => !u.parts.includes(c) ? [c] : c.raw.split(/\s+/).map(raw => ({ raw, k: norm(raw), w: norm(raw), es: "", score: 0, voc: [], label: c.label, mine: true })));
      for (const x of gl) {
        if (x.used) continue;
        const i = one.findIndex((_, j) => x.w.every((w, q) => one[j + q]?.mine && !one[j + q].es && one[j + q].k === w)); if (i < 0) continue;
        x.used = true; one.splice(i, x.w.length, { raw: one.slice(i, i + x.w.length).map(c => c.raw).join(" "), k: x.w.join(" "), w: x.w[0], es: x.es, score: 1e5, voc: [], mine: true });
      }
      line.splice(0, line.length, ...one); all.push(...one.filter(c => c.mine));
    }
    u.parts = all; u.miss = gl.some(x => !x.used);   // partida entre dos líneas: frase entera
  }
}
window.__subnivel = { analyse, solve };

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
.ln.gap{min-height:2.3em}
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
let cur = "", now = null, sel = null, resume = false, hide = 0, frozen = false;

function draw() {
  $("sub").className = (S.big ? "big " : "") + (S.box ? "box" : ""); if (!now) { $("sub").replaceChildren(); return; }
  const auto = S.mode === "auto";
  $("sub").replaceChildren(...now.lines.map(line => {
    // El hueco de la traducción se reserva desde el principio para que el texto no salte.
    const d = document.createElement("div"); d.className = "ln" + (auto && S.lvl > 0 && line.some(c => c.show || (!now.done && (c.score || c.cue) && line === now.lines[now.lines.length - 1])) ? " gap" : "");
    line.forEach(c => {
      const x = document.createElement("button"), i = document.createElement("i"); i.textContent = c.raw; x.append(i);
      x.className = (c.show ? "t " : "") + (sel === c ? "sel" : "");
      if (c.show && auto) { const s = document.createElement("span"); s.lang = "es"; s.textContent = c.es; x.append(s); }
      x.onclick = () => pick(c); d.append(x);
    });
    return d;
  }));
  const full = S.lvl === 0 ? (now.done ? whole() : "") : now.done ? now.units.filter(u => u.full).map(u => u.es).join(" – ") : "";
  if (auto && (S.lvl === 0 || full)) { const p = document.createElement("p"); p.className = "full"; p.lang = "es"; p.textContent = full; $("sub").append(p); }
}
const whole = () => now.units.map(u => u.cue ? "[" + u.es + "]" : u.es).filter(x => x && x !== "[]").join(now.units.filter(u => !u.cue).length > 1 ? " – " : " ");
// Inglés y español salen siempre a la vez. Casi siempre la traducción ya está hecha de antes;
// si no, se espera un momento a tenerla (como mucho WAIT) en vez de enseñar primero uno y luego otro.
const WAIT = 600, ready = new Map();
const stats = { ahead: 0, late: 0 };
const needs = a => S.mode === "auto" && (S.lvl === 0 || a.lines.some(l => l.some(c => c.score || c.cue)));
function prepare(t) {
  let a = ready.get(t); if (a) return a;
  a = analyse(t); ready.set(t, a); if (ready.size > 400) ready.delete(ready.keys().next().value);
  a.wait = solve(a).catch(e => { a.err = "No se pudo traducir: " + (e.message || e); a.done = true; ready.delete(t); });
  return a;
}
function setText(t) {
  cur = t; const a = t ? prepare(t) : null; ahead(t);
  if (!a || a.done || !needs(a)) { if (a && a.done && needs(a)) stats.ahead++; now = a; draw(); if (a && !a.done) a.wait.then(() => { if (now === a) draw(); }); return; }
  now = null; draw(); now = a; stats.late++;
  let shown = false; const show = () => { if (now !== a || cur !== t) return; if (!shown || a.done) { shown = true; draw(); } };
  a.wait.then(show); setTimeout(() => { if (!shown) show(); }, WAIT);
}
const again = () => { ready.clear(); if (ai.lvl !== S.lvl) aiLoad(); ai.rest = ai.rest === Infinity ? Infinity : 0; aiFill(); };   // al cambiar de nivel o de palabras sabidas

/* ---------- Traducir por adelantado ---------- */
let tracks = [], track = null, shift = 0, busy = false;
const flat = t => t.replace(/\s+/g, " ").trim();
function seconds(v, rate) {
  if (!v) return NaN; let m;
  if ((m = v.match(/^([\d.]+)t$/))) return m[1] / rate;
  if ((m = v.match(/^([\d.]+)(ms|s|m|h)$/))) return m[1] * { ms: .001, s: 1, m: 60, h: 3600 }[m[2]];
  if ((m = v.match(/^(?:(\d+):)?(\d+):(\d+)([.,:]\d+)?$/))) return (m[1] || 0) * 3600 + m[2] * 60 + +m[3] + (m[4] && m[4][0] !== ":" ? +m[4].replace(",", ".") : 0);
  return NaN;
}
function readTrack(raw) {
  const cues = []; let lang = "";
  if (/^\s*\uFEFF?\s*WEBVTT/.test(raw)) {
    for (const b of raw.replace(/\r/g, "").split(/\n\n+/)) {
      const m = b.match(/([\d:.]+) --> ([\d:.]+)[^\n]*\n([\s\S]+)/);
      if (m) cues.push({ a: seconds(m[1]), t: m[3].replace(/<[^>]+>/g, "").replace(/&lrm;|&rlm;/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ") });
    }
  } else {
    const x = new DOMParser().parseFromString(raw, "text/xml"), root = x.documentElement;
    lang = root.getAttribute("xml:lang") || ""; const rate = +(root.getAttribute("ttp:tickRate") || 1e7);
    for (const p of x.getElementsByTagNameNS("*", "p")) {
      let t = ""; (function walk(n) { if (n.nodeType === 3) t += n.data.replace(/\s+/g, " "); else if (n.localName === "br") t += "\n"; else n.childNodes.forEach(walk); })(p);
      cues.push({ a: seconds(p.getAttribute("begin"), rate), t });
    }
  }
  const out = [];
  for (const c of cues) {
    c.t = c.t.split("\n").map(flat).filter(Boolean).join("\n"); if (!c.t || isNaN(c.a)) continue;
    const l = out[out.length - 1]; if (l && Math.abs(l.a - c.a) < .01) l.t += "\n" + c.t; else out.push(c);
  }
  return out.length > 5 ? { lang, cues: out.sort((p, q) => p.a - q.a) } : null;
}
addEventListener("message", e => {
  if (e.origin !== location.origin || typeof e.data?.subnivelTrack !== "string") return;
  try { const t = readTrack(e.data.subnivelTrack); if (t && !tracks.some(o => o.cues.length === t.cues.length && o.cues[0].t === t.cues[0].t)) { if (/^en|^$/i.test(t.lang) && learnNames(t.cues)) ready.clear(); tracks.push(t); if (tracks.length > 6) tracks.shift(); ahead(cur); aiFill(); } } catch {}
});
window.postMessage({ subnivelAsk: true }, location.origin);
// Con la frase que está sonando se sabe por dónde vamos; se preparan las siguientes.
function ahead(t) {
  const v = video(); if (!v || !tracks.length || !watching()) return;
  if (t) {
    const k = flat(t); let best = null;
    for (const o of [track, ...tracks]) if (o) for (const c of o.cues) if (flat(c.t) === k) { const d = Math.abs(v.currentTime - c.a - shift); if (!best || d < best.d - .01) best = { o, c, d }; }
    if (best) { track = best.o; const d = v.currentTime - best.c.a; if (Math.abs(d - shift) > 3) shift = d; }
  }
  fill();
}
/* La IA traduce por bloques, con lo anterior como contexto, y va siempre por delante del vídeo. */
const ai = { key: null, models: null, n: 0, busy: false, rest: 0, fails: 0, state: "", lvl: -1, id: "" };
const aiOn = () => S.ai && ai.key === true;
ask("aiStatus").then(k => { ai.key = !!k; aiFill(); }).catch(() => { ai.key = null; });   // null: app antigua, sin IA
const episode = () => (location.pathname.match(/\/watch\/(\d+)/) || [])[1] || "";
const LEVEL = { 1: "un principiante no sabría: hasta 3 por texto, también palabras corrientes", 2: "alguien de nivel intermedio no sabría: hasta 2 por texto; nada de palabras básicas", 3: "alguien avanzado no sabría: solo jerga, juegos de palabras y cosas muy de Estados Unidos, hasta 2 por texto, y a menudo ninguna" };
function aiPrompt(items, before) {
  const title = document.querySelector('[data-uia="video-title"]')?.innerText?.replace(/\s+/g, " ").slice(0, 120) || document.title.replace(/netflix/i, "").trim();
  return `Traduce subtítulos de inglés a español de España para alguien que está aprendiendo inglés.${title ? " Título: " + title + "." : ""}
- Traduce por el sentido y según la escena, como lo diría un español hablando. Nada literal: ironía, bromas, dobles sentidos y frases hechas tienen que entenderse.
- Breve: es un subtítulo. Los nombres propios, también los de mascotas, se dejan igual.
- Los textos con "c":1 son sonidos o acotaciones; tradúcelos como tales, en minúscula y sin corchetes ("suena el teléfono").
- Una frase puede seguir en el texto siguiente: traduce cada texto por separado, pero que encajen.${S.lvl ? `
- "g": expresiones que ${LEVEL[S.lvl]}. Cada una es [trozo copiado exacto y seguido del inglés, su significado en ESTA frase, de 1 a 4 palabras]. Los verbos con partícula y frases hechas van enteros. Nada de nombres propios ni obviedades como "okay". Si no hay, [].` : ""}
Lo que se ha dicho justo antes, solo como contexto: ${JSON.stringify(before)}
Traduce: ${JSON.stringify(items)}
Responde solo con un array JSON, un objeto por texto y con su mismo "i": ${S.lvl ? '{"i":0,"es":"...","g":[["...","..."]]}' : '{"i":0,"es":"..."}'}`;
}
async function aiModels() {
  if (ai.models) return ai.models;
  const l = JSON.parse(await ask("ai", "", { model: "" })).models || [];
  const v = l.filter(m => (m.supportedGenerationMethods || []).includes("generateContent")).map(m => m.name.replace("models/", "")).map(n => [n, n.match(/^gemini-(\d+(?:\.\d+)?)-flash(-lite)?$/)]).filter(x => x[1]);
  v.sort((a, b) => (!!a[1][2] - !!b[1][2]) || (b[1][1] - a[1][1]));   // primero los Flash más nuevos, luego los Lite
  ai.models = v.map(x => x[0]).slice(0, 8); if (!ai.models.length) throw new Error("No hay modelos disponibles");
  return ai.models;
}
async function aiAsk(prompt) {
  const models = await aiModels(), body = JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: .3, responseMimeType: "application/json" } });
  let last;
  for (let t = 0; t < models.length; t++) {
    const m = models[(ai.n + t) % models.length];
    try {
      const r = JSON.parse(await ask("ai", body, { model: m })), txt = (r.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || "").join("");
      const out = JSON.parse(txt.replace(/^[^[]*/, "").replace(/[^\]]*$/, "")); if (!Array.isArray(out)) throw new Error("respuesta rara");
      ai.n = (ai.n + t) % models.length; ai.model = m; return out;
    } catch (e) { last = e; if (/HTTP 40[13]|API key|SIN_CLAVE/.test(e.message || e)) throw e; }   // clave mala: no insistir
  }
  throw last;
}
// Lo traducido se guarda por capítulo: volver a verlo o recargar no gasta peticiones.
const aiSlot = () => `subnivel-ia-${episode()}-${S.lvl}`;
function aiLoad() {
  const id = episode(); if (ai.id === id && ai.lvl === S.lvl) return; ai.id = id; ai.lvl = S.lvl; AI.clear(); ready.clear();
  try { for (const [k, v] of JSON.parse(localStorage.getItem(aiSlot()) || "[]")) AI.set(k, v); } catch {}
}
function aiSave() {
  const name = aiSlot(), text = JSON.stringify([...AI]);
  for (let n = 0; n < 4; n++) {
    try { localStorage.setItem(name, text); const l = Object.keys(localStorage).filter(k => k.startsWith("subnivel-ia-")); if (l.length <= 6) return; const old = l.find(k => k !== name); localStorage.removeItem(old); return; }
    catch { const old = Object.keys(localStorage).find(k => k.startsWith("subnivel-ia-") && k !== name); if (!old) return; localStorage.removeItem(old); }
  }
}
async function aiFill() {
  if (ai.busy || !aiOn() || Date.now() < ai.rest || !watching() || !S.on) return;
  const v = video(), o = track || tracks.find(x => /^en/i.test(x.lang)); if (!v || !o) return;
  aiLoad(); const p = v.currentTime - shift, from = o.cues.findIndex(c => c.a > p - 2 && !AI.has(c.t));
  if (from < 0 || o.cues[from].a > p + 420) return;
  const near = o.cues[from].a < p + 30, list = [], seen = new Set();
  for (let i = from; i < o.cues.length && list.length < (near ? 14 : 45); i++) if (!AI.has(o.cues[i].t) && !seen.has(o.cues[i].t)) { seen.add(o.cues[i].t); list.push(o.cues[i]); }
  const items = [], where = [], lvl = S.lvl, id = ai.id;
  list.forEach((c, k) => { let n = 0; for (const u of analyse(c.t).units) if (!(u.cue && u.es)) { where.push([k, n++]); items.push(u.cue ? { i: items.length, t: u.src, c: 1 } : { i: items.length, t: u.src }); } });
  ai.busy = true;
  try {
    const got = items.length ? await aiAsk(aiPrompt(items, o.cues.slice(Math.max(0, from - 10), from).map(c => flat(c.t)))) : [];
    if (lvl !== S.lvl || id !== episode()) return;
    const acc = list.map(() => []), need = list.map(() => 0); where.forEach(([k]) => need[k]++);
    for (const x of got) { const w = where[x && x.i]; if (w && typeof x.es === "string" && x.es.trim()) acc[w[0]][w[1]] = { es: x.es.trim(), g: Array.isArray(x.g) ? x.g.filter(y => Array.isArray(y) && typeof y[0] === "string" && typeof y[1] === "string") : [] }; }
    let ok = 0; list.forEach((c, k) => { if (Object.keys(acc[k]).length === need[k]) { AI.set(c.t, acc[k]); ready.delete(c.t); ok++; } });
    if (!ok) throw new Error("respuesta incompleta");
    ai.fails = 0; ai.state = "funcionando (" + ai.model + ")"; aiSave(); fill();
  } catch (e) {
    const m = String(e.message || e); ai.fails++;
    if (/HTTP 40[013].*(API key|API_KEY)|HTTP 40[13]|SIN_CLAVE/i.test(m)) { ai.state = "la clave no vale"; ai.rest = Infinity; }
    else { ai.state = /HTTP 429/.test(m) ? "límite gratis alcanzado; usando el del iPhone" : "fallo: " + m.slice(0, 120); ai.rest = Date.now() + Math.min(15, ai.fails * ai.fails) * 60000; }
  } finally { ai.busy = false; if (!ai.rest || Date.now() >= ai.rest) setTimeout(aiFill, 4500); }
}

async function fill() {
  if (busy) return; busy = true;
  try {
    for (;;) {
      const v = video(), o = track || tracks.find(x => /^en/i.test(x.lang)); if (!v || !o || !S.on || !watching()) break;
      const p = v.currentTime - shift, c = o.cues.find(c => c.a > p - .5 && c.a < p + 60 && !ready.has(c.t)); if (!c) break;
      await prepare(c.t).wait; if (!ready.has(c.t)) break;   // si falla la traducción no se insiste
    }
  } finally { busy = false; }
}
setInterval(() => { if (tracks.length && watching()) { aiFill(); fill(); } }, 3000);

function card(en, es, note, known) {
  const c = $("card"); c.hidden = false; c.replaceChildren();
  const d = document.createElement("div"), n = document.createElement("nav");
  for (const [k, v] of [["en", en], ["es", es], ["n", note]]) if (v) { const p = document.createElement("p"); p.className = k; p.textContent = v; d.append(p); }
  const go = document.createElement("button"); go.className = "b"; go.textContent = "Seguir"; go.onclick = () => close(true); n.append(go);
  if (known) { const b = document.createElement("button"), is = S.known.includes(known); b.className = "b a"; b.textContent = is ? "Volver a traducirla" : "Ya me la sé";
    b.onclick = () => { S.known = is ? S.known.filter(x => x !== known) : [...S.known, known]; save(); again(); close(true); }; n.append(b); }
  c.append(d, n);
}
function stop() { const v = video(); if (!frozen) resume = !!v && !v.paused; frozen = true; v?.pause(); }
function close(play) { sel = null; frozen = false; $("card").hidden = true; if (play && resume) video()?.play().catch(() => {}); setText(read()); }
async function pick(c) {
  const a = now; stop(); sel = c; draw(); const en = c.raw.replace(/[.,?!]+$/, "");
  card(en, "Traduciendo…", "", c.cue ? "" : c.k); await a.wait; if (sel !== c) return;
  const u = a.units.find(u => u.parts.includes(c)), own = c.es || (c.e ? c.e.es : "");
  // Sin una traducción confirmada se enseña la frase, no una palabra al azar.
  card(en, own || (u && u.es) || a.err || "Sin traducción", [c.note, own && !c.cue && u && u.es ? "En esta frase: " + u.es : ""].filter(Boolean).join(" · "), c.cue ? "" : c.k);
}
async function sentence() {
  if (!now) return; const a = now, me = {}; stop(); sel = me; card("", "Traduciendo…"); await a.wait;
  if (sel === me) card("", a.err || whole());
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
    `Error del vídeo: ${e ? e.code + " " + e.message : "ninguno"}`, `Por adelantado: ${tracks.length} archivos, ${track ? "en uso" : "sin usar"}; a tiempo ${stats.ahead}, con espera ${stats.late}`, `IA: ${ai.key === null ? "no disponible" : ai.key ? ai.state || "con clave" : "sin clave"}, ${AI.size} frases`, `Subtítulo de la web: ${document.querySelector(BOX) ? "encontrado" : "no encontrado"}`,
    `Mensaje: ${(document.querySelector("[data-uia*=error],.error-page,.nfp-fatal-error")?.innerText || "ninguno").slice(0, 300)}`, `iOS: ${navigator.userAgent.slice(0, 90)}`].join("\n");
}
function settings() {
  const a = $("set"); a.hidden = false; a.replaceChildren();
  const add = (tag, cls, txt, fn, to = a) => { const x = document.createElement(tag); x.className = cls; x.textContent = txt; if (fn) x.onclick = fn; to.append(x); return x; };
  const done = () => { save(); again(); look(); if (!frozen) setText(read()); settings(); };
  add("button", "b", "Listo", () => { a.hidden = true; });
  const seg = (title, key, opts) => { add("h3", "", title); const d = add("div", "seg", ""); for (const [v, n] of opts) add("button", S[key] === v ? "y" : "", n, () => { S[key] = v; done(); }, d); };
  seg("Nivel", "lvl", [[0, "Desde cero"], [1, "Fácil"], [2, "Medio"], [3, "Difícil"]]);
  add("p", "n", ["La frase entera en español debajo.", "Hasta 3 por línea, también palabras básicas.", "Hasta 2 por línea: expresiones y palabras menos comunes.", "Hasta 2 por línea: solo jerga y palabras raras."][S.lvl]).style.marginTop = ".5em";
  seg("Traducción", "mode", [["auto", "Automática"], ["tap", "Al tocar"]]);
  add("p", "n", "Pon el audio y los subtítulos en inglés en el menú del vídeo.").style.marginTop = ".6em";
  for (const [k, n] of [["on", "Subtítulos con traducción"], ["big", "Letra grande"], ["box", "Fondo negro"], ["fill", "Llenar la pantalla (recorta bordes)"]]) {
    const b = add("button", "sw" + (S[k] ? " y" : ""), n, () => { S[k] = !S[k]; done(); }); add("b", "", S[k] ? "Sí" : "No", null, b); }
  if (ai.key !== null) {
    add("h3", "", "Traducción con IA (Gemini)");
    if (ai.key) { const b = add("button", "sw" + (S.ai ? " y" : ""), "Usar la IA", () => { S.ai = !S.ai; if (!S.ai) AI.clear(), ai.id = ""; done(); }); add("b", "", S.ai ? "Sí" : "No", null, b); }
    add("p", "n", ai.key ? "Estado: " + (S.ai ? ai.state || "empieza al poner un capítulo" : "apagada") + "." : "Entiende el contexto y las bromas. Los subtítulos de lo que ves se envían a Google. Sin clave se usa el traductor del iPhone.");
    const n = document.createElement("nav"); n.style.marginTop = ".5em"; a.append(n);
    add("button", "b a", ai.key ? "Cambiar o borrar la clave" : "Poner la clave", async () => {
      const r = await ask("aiKey"); if (r === "guardada" || r === "borrada") { ai.key = r === "guardada"; ai.models = null; ai.rest = 0; ai.fails = 0; ai.state = ""; if (!ai.key) { AI.clear(); ai.id = ""; } ready.clear(); aiFill(); } settings();
    }, n);
  }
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
