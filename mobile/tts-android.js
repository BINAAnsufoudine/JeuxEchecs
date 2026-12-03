/* Voix de Maître Sissa dans l'appli Android : le navigateur intégré d'Android (WebView) ne fournit pas la synthèse
   vocale du web (speechSynthesis). On la remplace par la synthèse vocale d'Android, via le module TextToSpeech de
   Capacitor, avec la même interface : l'appli web n'a rien à changer. Chargé avant app.js, seulement dans l'APK. */
(function () {
  'use strict';
  const cap = window.Capacitor;
  const native = cap && cap.Plugins && cap.Plugins.TextToSpeech;
  if (!native || (window.speechSynthesis && typeof window.speechSynthesis.speak === 'function')) return;

  function SpeechSynthesisUtterance(text) {
    this.text = String(text || ''); this.lang = document.documentElement.lang === 'en' ? 'en-US' : 'fr-FR';
    this.rate = 1; this.pitch = 1; this.volume = 1; this.voice = null;
    this.onstart = null; this.onend = null; this.onerror = null; this.onboundary = null;
  }
  let current = null;
  const fire = (u, name, payload) => { if (typeof u[name] === 'function') { try { u[name](payload || { utterance: u }); } catch (e) { /* rien */ } } };
  const synth = {
    speaking: false, pending: false, paused: false, onvoiceschanged: null,
    getVoices() { return []; },
    speak(u) {
      current = u; synth.speaking = true;
      fire(u, 'onstart');
      native.speak({ text: u.text, lang: u.lang || 'fr-FR', rate: u.rate || 1, pitch: u.pitch || 1, volume: u.volume == null ? 1 : u.volume, category: 'playback' })
        .then(() => { if (current === u) { current = null; synth.speaking = false; } fire(u, 'onend'); })
        .catch((error) => { if (current === u) { current = null; synth.speaking = false; } fire(u, 'onerror', { utterance: u, error }); });
    },
    cancel() { current = null; synth.speaking = false; native.stop().catch(() => {}); },
    pause() {}, resume() {},
  };
  window.SpeechSynthesisUtterance = SpeechSynthesisUtterance;
  try { Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true }); } catch (e) { window.speechSynthesis = synth; }
})();
