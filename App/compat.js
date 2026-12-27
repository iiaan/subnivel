// Modo compatibilidad: en iPhone el vídeo por trozos se llama ManagedMediaSource.
// Lo presenta con el nombre habitual para las webs que solo buscan ese.
(() => {
  if (window.MediaSource || !window.ManagedMediaSource) return;
  window.MediaSource = window.ManagedMediaSource;
  const make = document.createElement;
  document.createElement = function (name, ...rest) {
    const el = make.call(this, name, ...rest);
    if (String(name).toLowerCase() === "video") el.disableRemotePlayback = true;
    return el;
  };
})();
