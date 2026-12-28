// Tidewright: the sound of the page, made on the spot from filtered noise and a few soft tones. Off until asked for.
window.SOUND = () => {
  "use strict";
  const air = new AudioContext(), out = air.createGain(); out.gain.value = 0; out.connect(air.destination);
  const hiss = air.createBuffer(1, air.sampleRate * 4, air.sampleRate), wave = hiss.getChannelData(0);
  for (let i = 0, low = 0; i < wave.length; i++) { low = (low + .03 * (Math.random() * 2 - 1)) / 1.03; wave[i] = low * 4; }
  const noise = () => Object.assign(air.createBufferSource(), { buffer: hiss, loop: true });
  for (const [pitch, swell, loud] of [[420, .09, .5], [900, .13, .22]]) { // two layers of surf that swell at their own pace
    const sea = noise(), dark = Object.assign(air.createBiquadFilter(), { type: "lowpass" }), level = air.createGain(), breath = air.createOscillator(), depth = air.createGain();
    dark.frequency.value = pitch; level.gain.value = loud; breath.frequency.value = swell; depth.gain.value = loud * .6;
    breath.connect(depth).connect(level.gain); sea.connect(dark).connect(level).connect(out); sea.start(); breath.start();
  }
  let on = false;
  const tone = (pitch, wait, loud, long) => {
    if (!on) return;
    const t = air.currentTime + wait, voice = air.createOscillator(), level = air.createGain(); voice.frequency.value = pitch;
    level.gain.setValueAtTime(0, t); level.gain.linearRampToValueAtTime(loud, t + .015); level.gain.exponentialRampToValueAtTime(.0001, t + long);
    voice.connect(level).connect(out); voice.start(t); voice.stop(t + long);
  };
  document.addEventListener("visibilitychange", () => { if (document.hidden) air.suspend(); else if (on) air.resume(); });
  return {
    toggle() { on = !on; if (on) air.resume(); out.gain.setTargetAtTime(on ? .5 : 0, air.currentTime, .25); setTimeout(() => { if (!on) air.suspend(); }, 1500); return on; },
    thud() { tone(82, 0, .7, .5); tone(123, .03, .25, .35); },
    chime() { [392, 494, 587, 784].forEach((pitch, i) => { tone(pitch, i * .16, .22, 2.4); tone(pitch * 2, i * .16, .05, 1.6); }); }
  };
};
