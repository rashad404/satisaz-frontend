// Original vector portrait, animated locally. No external media or speech service.
export const portrait = `<svg viewBox="0 0 80 80" aria-hidden="true" class="portrait">
<defs><clipPath id="round"><circle cx="40" cy="40" r="40"/></clipPath></defs>
<g clip-path="url(#round)"><rect width="80" height="80" fill="#99e8c1"/>
<path fill="#20262b" d="M12 76Q18 60 16 38C12 0 52 -4 62 21Q68 34 64 48Q64 64 72 78Z"/>
<path fill="#144935" d="M5 84Q12 60 38 61Q69 60 76 84"/><path fill="#eca47a" d="M32 51V63Q40 73 48 63V51"/>
<path fill="#fcc299" d="M22 29Q20 48 30 55Q40 64 51 55Q60 47 58 29Q46 26 39 17Q32 27 22 29"/>
<path fill="none" stroke="#422923" stroke-width="2" stroke-linecap="round" d="M26 32Q30 29 34 31M46 31Q51 29 54 32"/>
<g class="eyes" fill="#292420"><ellipse cx="31" cy="37" rx="2" ry="2.6"/><ellipse cx="49" cy="37" rx="2" ry="2.6"/></g>
<path d="M40 37L38 43L41 44" stroke="#d38563" fill="none" stroke-linecap="round"/>
<path class="lips" fill="#a33739" d="M34 48Q40 50 46 48Q40 56 34 48"/>
<path fill="none" stroke="#f8fff8" stroke-width="2" d="M17 36C14 0 66 0 63 36M63 41Q65 53 50 53"/>
<g fill="#f8fff8"><rect x="14" y="33" width="7" height="13" rx="3"/><rect x="59" y="33" width="7" height="13" rx="3"/><rect x="46" y="51" width="8" height="4" rx="2"/></g>
<path fill="#fff" d="M30 61L40 68L32 74L25 63M50 61L40 68L48 74L55 63"/></g></svg>`;
export function speech(notify) {
  let current,
      version = 0,
      utterance;
  const tags = {
    az: 'az-AZ',
    en: 'en-US',
    ru: 'ru-RU'
  };

  function stop() {
    version++;

    if (current) {
      current.abort();
      current = null;
    }

    if (utterance) {
      window.speechSynthesis?.cancel();
      utterance = null;
    }

    notify('idle');
  }

  function speak(lang, value) {
    stop();
    const synth = window.speechSynthesis;
    const voice = synth?.getVoices().find(v => v.localService && v.lang.split('-')[0] === lang);
    if (!voice) return notify('unavailable');
    const turn = version;
    utterance = new SpeechSynthesisUtterance(value);
    utterance.voice = voice;
    utterance.lang = voice.lang;

    utterance.onend = () => turn === version && notify('idle');

    utterance.onerror = () => turn === version && notify('unavailable');

    notify('speaking');
    synth.speak(utterance);
  }

  async function listen(lang, callback) {
    stop();
    const turn = version,
          tag = tags[lang];
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;

    try {
      if (!Speech?.available || !('processLocally' in Speech.prototype)) return notify('unavailable');
      const state = await Speech.available({
        langs: [tag],
        processLocally: true
      });
      if (turn !== version) return;
      if (state !== 'available') return notify('unavailable');
      current = new Speech();
      current.processLocally = true;
      current.lang = tag;

      current.onresult = e => {
        if (turn === version) callback(e.results[0][0].transcript);
      };

      current.onend = () => {
        if (turn === version) {
          current = null;
          notify('idle');
        }
      };

      current.onerror = () => {
        if (turn === version) {
          current = null;
          version++;
          notify('unavailable');
        }
      };

      current.start();
      notify('listening');
    } catch {
      notify('unavailable');
    }
  }

  return {
    stop,
    speak,
    listen
  };
}
