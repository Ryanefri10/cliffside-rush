// Synthesised sound only (WebAudio, no audio files): an engine hum that follows the
// player's speed, a skid hiss, countdown beeps, a lap chime, a crash thud and a finish
// fanfare. Everything is guarded, so the game plays silent when audio is unavailable
// (screenshot mode) or muted, and nothing throws.

export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let skidGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      // Engine: two detuned saws through a lowpass, its pitch following speed.
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'sawtooth';
      engineOsc2.frequency.value = 82;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      engineOsc2.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(master);
      engineOsc.start();
      engineOsc2.start();
      // Skid: looped noise through a bandpass.
      const len = ctx.sampleRate;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 900;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      noise.connect(band);
      band.connect(skidGain);
      skidGain.connect(master);
      noise.start();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, when = 0) {
    if (!ensure() || muted) return;
    try {
      const t = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // A failed blip never stops the game.
    }
  }

  return {
    /** Call from a user gesture (start key / click) so the context is allowed to run. */
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    /** Engine hum + skid hiss follow the car, every frame. */
    drive(speed, slip, racing) {
      if (!ensure() || muted) return;
      try {
        const target = racing ? 0.045 + Math.min(0.05, Math.abs(speed) * 0.00012) : 0;
        engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
        const f = 55 + Math.abs(speed) * 0.85;
        engineOsc.frequency.setTargetAtTime(f, ctx.currentTime, 0.05);
        engineOsc2.frequency.setTargetAtTime(f * 1.494, ctx.currentTime, 0.05);
        skidGain.gain.setTargetAtTime(racing ? Math.min(0.09, slip * 0.0012) : 0, ctx.currentTime, 0.06);
      } catch {
        // Audio follows the game, never the other way round.
      }
    },
    beep(final) {
      tone(final ? 880 : 440, final ? 0.5 : 0.16, 'square', 0.12);
    },
    lap() {
      tone(660, 0.12, 'sine', 0.14);
      tone(990, 0.22, 'sine', 0.14, 0.12);
    },
    crash() {
      tone(140, 0.25, 'sine', 0.25);
      tone(70, 0.35, 'triangle', 0.2, 0.02);
    },
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.14, i * 0.13));
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
