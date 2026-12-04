// Every sound in Starward Survey is synthesised live with WebAudio: no audio files,
// nothing to load. A low drive hum follows the throttle, a sweep rises while a scan
// holds, and discoveries land on a small brass chime. The context opens on the
// player's first key or click, as browsers require.

/** Create the sound engine. All methods are safe to call before unlock; they stay silent. */
export function createAudio() {
  let ctx = null;
  let master = null;
  let humOsc = null;
  let humGain = null;
  let scanOsc = null;
  let scanGain = null;
  let muted = false;

  function unlock() {
    if (ctx !== null) {
      if (ctx.state === 'suspended') void ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (AC === undefined) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    // The drive hum: two detuned saws through a low pass, gain driven by setThrust.
    humOsc = ctx.createOscillator();
    humOsc.type = 'sawtooth';
    humOsc.frequency.value = 52;
    const humFilter = ctx.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.value = 220;
    humGain = ctx.createGain();
    humGain.gain.value = 0;
    humOsc.connect(humFilter).connect(humGain).connect(master);
    humOsc.start();
  }

  /** A short tone with an envelope; the one voice every effect is built from. */
  function tone(freq, seconds, type, volume, slideTo) {
    if (ctx === null || master === null) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + seconds + 0.05);
  }

  return {
    unlock,
    /** Throttle 0..1: raises the drive hum's gain and pitch while the drive burns. */
    setThrust(level) {
      if (ctx === null || humGain === null || humOsc === null) return;
      const now = ctx.currentTime;
      humGain.gain.setTargetAtTime(level * 0.16, now, 0.08);
      humOsc.frequency.setTargetAtTime(52 + level * 30, now, 0.1);
    },
    /** Start the rising scan sweep; progress 0..1 pushes its pitch up as the ring fills. */
    scanStart() {
      if (ctx === null || master === null || scanOsc !== null) return;
      scanOsc = ctx.createOscillator();
      scanOsc.type = 'sine';
      scanOsc.frequency.value = 320;
      scanGain = ctx.createGain();
      scanGain.gain.value = 0.05;
      scanOsc.connect(scanGain).connect(master);
      scanOsc.start();
    },
    scanProgress(p) {
      if (scanOsc !== null && ctx !== null) scanOsc.frequency.setTargetAtTime(320 + p * 560, ctx.currentTime, 0.05);
    },
    scanStop() {
      if (scanOsc !== null) {
        try { scanOsc.stop(); } catch { /* already stopped */ }
        scanOsc = null;
        scanGain = null;
      }
    },
    /** The discovery chime: three notes up a fifth, the sound of the log gaining a line. */
    chime() {
      tone(523.25, 0.5, 'triangle', 0.22);
      window.setTimeout(() => tone(783.99, 0.6, 'triangle', 0.2), 90);
      window.setTimeout(() => tone(1046.5, 0.9, 'sine', 0.18), 190);
    },
    /** A soft blip for fuel moving: one per second in the dock. */
    refuelTick() {
      tone(220 + Math.random() * 60, 0.12, 'square', 0.05);
    },
    click() {
      tone(660, 0.08, 'square', 0.08);
    },
    /** Two low pulses: the fuel warning and the stranded call share it. */
    alarm() {
      tone(196, 0.3, 'square', 0.14);
      window.setTimeout(() => tone(196, 0.4, 'square', 0.14), 220);
    },
    toggleMute() {
      muted = !muted;
      if (master !== null && ctx !== null) master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.02);
      return muted;
    },
  };
}
