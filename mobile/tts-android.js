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
  // Voix d'homme : parmi les voix françaises du téléphone, celles de Google nommées « frb » ou « frd » sont masculines ;
  // on prend de préférence une voix installée sur l'appareil (« local », utilisable hors ligne). Sans voix d'homme,
  // la voix par défaut parle un peu plus grave.
  let maleVoice = null, voiceList = [];
  const MALE = /x-fr[bd]|male|homme|thomas|nicolas|paul|henri/i;
  // le moteur vocal d'Android met un moment à démarrer : on redemande la liste des voix jusqu'à ce qu'elle arrive
  let voicesReady = false;
  const loadVoices = (tries) => native.getSupportedVoices().then(({ voices }) => {
    voiceList = voices || [];
    if (!voiceList.length) throw new Error('aucune voix');
    voicesReady = true;
    const fr = voiceList.map((v, i) => ({ v, i })).filter(({ v }) => /^fr/i.test(v.lang || ''));
    const male = fr.filter(({ v }) => MALE.test(`${v.voiceURI} ${v.name}`));
    const pick = male.find(({ v }) => v.localService !== false && !/network/i.test(v.voiceURI)) || male[0];
    maleVoice = pick ? pick.i : null;
    console.info(`[voix] ${fr.length} voix françaises ; voix d'homme : ${pick ? pick.v.voiceURI : 'aucune (voix par défaut, plus grave)'}`);
  }).catch(() => { if (tries > 0) setTimeout(() => loadVoices(tries - 1), 1500); });
  loadVoices(8);
  const fire = (u, name, payload) => { if (typeof u[name] === 'function') { try { u[name](payload || { utterance: u }); } catch (e) { /* rien */ } } };
  const synth = {
    speaking: false, pending: false, paused: false, onvoiceschanged: null,
    getVoices() { return []; },
    speak(u) {
      current = u; synth.speaking = true;
      fire(u, 'onstart');
      const french = /^fr/i.test(u.lang || 'fr');
      const options = { text: u.text, lang: u.lang || 'fr-FR', rate: u.rate || 1, pitch: (u.pitch || 1) * (french && maleVoice == null ? 0.85 : 1), volume: u.volume == null ? 1 : u.volume, category: 'playback' };
      if (french && maleVoice != null) options.voice = maleVoice;
      native.speak(options)
        .then(() => { if (current === u) { current = null; synth.speaking = false; } fire(u, 'onend'); })
        .catch((error) => { if (current === u) { current = null; synth.speaking = false; } fire(u, 'onerror', { utterance: u, error }); });
    },
    cancel() { current = null; synth.speaking = false; native.stop().catch(() => {}); },
    pause() {}, resume() {},
  };
  window.SpeechSynthesisUtterance = SpeechSynthesisUtterance;
  try { Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true }); } catch (e) { window.speechSynthesis = synth; }
})();
