// El iPhone no tiene MediaSource; trae ManagedMediaSource, que hace lo mismo.
// Netflix solo busca el primero (error S7351), así que se lo damos con ese nombre.
(() => {
  if (window.MediaSource || !window.ManagedMediaSource) return;
  window.MediaSource = window.ManagedMediaSource;
  // ManagedMediaSource exige apagar AirPlay en el vídeo antes de asignarle el origen.
  const noAirPlay = el => { try { if (el instanceof HTMLMediaElement) el.disableRemotePlayback = true; } catch {} return el; };
  const make = Document.prototype.createElement;
  Document.prototype.createElement = function (...a) { return noAirPlay(make.apply(this, a)); };
  for (const name of ["src", "srcObject"]) {
    const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, name);
    if (d && d.set) Object.defineProperty(HTMLMediaElement.prototype, name, { ...d, set(v) { noAirPlay(this); d.set.call(this, v); } });
  }
})();

// Netflix baja el archivo de subtítulos del capítulo entero al empezar. Se lo pasamos a la app
// para que traduzca cada frase antes de que se diga. No toca el vídeo ni cambia nada de la web.
(() => {
  const kept = []; let seen = 0;
  const send = text => { try { window.postMessage({ subnivelTrack: text }, location.origin); } catch {} };
  const sniff = data => {
    try {
      let t = data;
      if (typeof t !== "string") {
        const b = new Uint8Array(data); if (b.length < 40 || b.length > 6e6) return;
        const h = String.fromCharCode(...b.subarray(0, 12)); if (!/<\?xml|<tt|WEBVTT/.test(h)) return;
        t = new TextDecoder().decode(b);
      }
      if (t.length > 6e6 || !/^\s*\uFEFF?\s*(WEBVTT|<tt[\s:>]|<\?xml[^>]*>\s*(<!--[\s\S]*?-->\s*)*<(\w+:)?tt[\s>])/.test(t.slice(0, 3000))) return;
      kept.push(t); seen++; if (kept.length > 8) kept.shift(); send(t);
    } catch {}
  };
  addEventListener("message", e => { if (e.origin === location.origin && e.data && e.data.subnivelAsk) kept.forEach(send); });
  // El español oficial del capítulo: se activa un momento esa pista para que la web baje su archivo
  // y se vuelve a dejar la que había. Es lo mismo que cambiar el idioma en el menú y volver.
  const wait = ms => new Promise(r => setTimeout(r, ms)), tell = s => window.postMessage({ subnivelES: s }, location.origin);
  let working = false;
  async function spanish() {
    if (working) return; working = true;
    try {
      const api = window.netflix.appContext.state.playerApp.getAPI().videoPlayer, id = (location.pathname.match(/\/watch\/(\d+)/) || [])[1];
      const all = api.getAllPlayerSessionIds().map(s => ({ s, p: api.getVideoPlayerBySessionId(s) })).filter(x => x.p);
      const own = x => { try { return String(x.p.getMovieId()) === id; } catch { return false; } };
      const p = (all.find(own) || all.filter(x => /^watch/.test(x.s)).pop() || all.pop() || {}).p;
      const list = (p && p.getTimedTextTrackList() || []).filter(t => t && !t.isNoneTrack && !t.isForcedNarrative && !t.isImageBased), was = p && p.getTimedTextTrack();
      if (!list.length || !was) return tell("espera");
      const cc = t => /closed|assistive/i.test((t.rawTrackType || "") + (t.trackType || "")) ? 1 : 0, rank = t => (/^es-ES$/i.test(t.bcp47) ? 0 : /^es$/i.test(t.bcp47) ? 1 : 2) * 2 + cc(t);
      const es = list.filter(t => /^es\b/i.test(t.bcp47 || "")).sort((a, b) => rank(a) - rank(b))[0];
      if (!es) return tell("no hay: " + [...new Set(list.map(t => t.bcp47))].join(" "));
      if (/^es\b/i.test(was.bcp47 || "")) return tell("ya puesto");
      const n = seen; tell("cambiando");
      try { await p.setTimedTextTrack(es); for (let i = 0; i < 50 && seen === n; i++) await wait(100); }
      finally {
        for (let i = 0; i < 4; i++) { try { await p.setTimedTextTrack(was); } catch {} await wait(250); let t; try { t = p.getTimedTextTrack(); } catch {} if (t && t.trackId === was.trackId) break; }
      }
      tell(seen === n ? "sin archivo" : "listo");
    } catch (e) { tell("fallo: " + (e && e.message || e)); } finally { working = false; }
  }
  addEventListener("message", e => { if (e.origin === location.origin && e.data && e.data.subnivelWant) spanish(); });
  const xs = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (...a) {
    this.addEventListener("load", () => {
      try {
        const r = this.responseType;
        if (r === "" || r === "text") sniff(this.responseText);
        else if (r === "arraybuffer" && this.response) sniff(this.response);
        else if (r === "document" && this.response) sniff(new XMLSerializer().serializeToString(this.response));
        else if (r === "blob" && this.response && this.response.size < 6e6 && !/video|audio|image/.test(this.response.type)) this.response.arrayBuffer().then(sniff, () => {});
      } catch {}
    });
    return xs.apply(this, a);
  };
  const f = window.fetch;
  if (f) window.fetch = function (...a) {
    const p = f.apply(this, a);
    p.then(r => {
      const u = r.url || "", n = +r.headers.get("content-length");
      if (!r.ok || /\/range\//.test(u) || n > 6e6 || /video|audio|image|javascript|css|json/.test(r.headers.get("content-type") || "")) return;
      if (/nflxvideo|nflxso|ttml|dfxp|vtt/.test(u)) r.clone().arrayBuffer().then(sniff, () => {});
    }, () => {});
    return p;
  };
})();
