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
