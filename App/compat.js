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
  const kept = [];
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
      kept.push(t); if (kept.length > 6) kept.shift(); send(t);
    } catch {}
  };
  addEventListener("message", e => { if (e.origin === location.origin && e.data && e.data.subnivelAsk) kept.forEach(send); });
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
