// All sound is synthesised with WebAudio: no audio files, nothing fetched. The context is
// created lazily on the first user gesture (browsers forbid it before one); in screenshot mode
// it is never created at all. A tiny step sequencer plays a quiet bass-and-sparkle loop.
export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let musicTimer = null;
  let nextNoteTime = 0;
  let stepIndex = 0;

  // A minor-key bass walk with a bright top note every fourth step.
  const BASS = [110, 0, 110, 130.81, 98, 0, 98, 116.54, 110, 0, 110, 130.81, 146.83, 130.81, 98, 87.31];
  const SPARKLE = [440, 0, 523.25, 0, 659.25, 0, 523.25, 0, 440, 0, 587.33, 0, 659.25, 0, 783.99, 0];
  const STEP_SECONDS = 0.21;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(frequency, seconds, type, volume, when = 0, slideTo = 0) {
    if (context === null || master === null || muted) return;
    const start = context.currentTime + when;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slideTo > 0) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.02);
  }

  function noise(seconds, volume, lowpass = 1200) {
    if (context === null || master === null || muted) return;
    const start = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  function scheduleMusic() {
    if (context === null || muted) return;
    while (nextNoteTime < context.currentTime + 0.18) {
      const bass = BASS[stepIndex % BASS.length];
      const sparkle = SPARKLE[stepIndex % SPARKLE.length];
      if (bass > 0) tone(bass, STEP_SECONDS * 0.9, 'triangle', 0.16, nextNoteTime - context.currentTime);
      if (sparkle > 0 && stepIndex % 4 === 2) tone(sparkle, STEP_SECONDS * 0.7, 'sine', 0.05, nextNoteTime - context.currentTime);
      nextNoteTime += STEP_SECONDS;
      stepIndex += 1;
    }
  }

  return {
    /** Call from a user gesture; does nothing in screenshot mode. */
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },
    startMusic() {
      if (!ensure()) return;
      if (musicTimer !== null) return;
      nextNoteTime = context.currentTime + 0.05;
      stepIndex = 0;
      musicTimer = window.setInterval(scheduleMusic, 90);
    },
    stopMusic() {
      if (musicTimer !== null) {
        window.clearInterval(musicTimer);
        musicTimer = null;
      }
    },
    setMuted(value) {
      muted = value;
      if (master !== null) master.gain.value = muted ? 0 : 0.5;
      if (muted) this.stopMusic();
    },
    isMuted() {
      return muted;
    },
    shoot() {
      tone(920, 0.09, 'square', 0.07, 0, 240);
    },
    explosion(big) {
      noise(big ? 0.5 : 0.28, big ? 0.32 : 0.2, big ? 900 : 1600);
      tone(big ? 90 : 140, 0.3, 'sine', 0.22, 0, 40);
    },
    pickup() {
      tone(660, 0.08, 'sine', 0.12);
      tone(990, 0.12, 'sine', 0.12, 0.07);
    },
    hit() {
      tone(160, 0.35, 'sawtooth', 0.25, 0, 50);
      noise(0.3, 0.25, 700);
    },
    waveClear() {
      [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => tone(frequency, 0.16, 'triangle', 0.14, index * 0.09));
    },
    gameOver() {
      [392, 311.13, 261.63, 196].forEach((frequency, index) => tone(frequency, 0.3, 'triangle', 0.14, index * 0.16));
    },
  };
}
