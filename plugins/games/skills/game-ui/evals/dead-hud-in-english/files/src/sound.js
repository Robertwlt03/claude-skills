// Plays short tones. Every sound of the game goes through here.
let audio;

export function tone(pitch, seconds) {
  audio ??= new AudioContext();
  const source = audio.createOscillator();
  const volume = audio.createGain();
  volume.gain.value = 0.2;
  source.frequency.value = pitch;
  source.connect(volume).connect(audio.destination);
  source.start();
  source.stop(audio.currentTime + seconds);
}

export const playHit = () => tone(220, 0.08);
export const playMusicNote = (step) => tone([262, 330, 392, 330][step % 4], 0.3);
