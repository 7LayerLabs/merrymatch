// Synthesized Web Audio sound effects for the envelope reveal and tactile moments.
// Zero audio files required. Sound stays OFF unless enabled; choice is stored locally.

const KEY = "mm-sound";
let ctx: AudioContext | null = null;
const listeners = new Set<() => void>();

export function subscribeSound(listener: () => void) {
  listeners.add(listener);
  if (typeof window !== "undefined") {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) listener();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }
  return () => {
    listeners.delete(listener);
  };
}

export function soundOn(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function setSoundOn(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {}
  listeners.forEach((l) => l());
}

/** Call from a tap so the browser unlocks audio. */
export function primeAudio() {
  if (!soundOn()) return null;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx ??= new AC();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Soft papery anticipation rustle while the envelope shakes. */
export function playRattle() {
  const a = primeAudio();
  if (!a) return;
  const times = [0.06, 0.24, 0.42, 0.58, 0.72];
  times.forEach((offset, idx) => {
    const t = a.currentTime + offset;
    const len = 0.065;
    const buf = a.createBuffer(1, Math.floor(a.sampleRate * len), a.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const env = Math.sin((i / data.length) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.4;
    }
    const src = a.createBufferSource();
    src.buffer = buf;
    const bp = a.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1100 + idx * 220;
    bp.Q.value = 1.6;
    const g = a.createGain();
    g.gain.value = 0.18;
    src.connect(bp).connect(g).connect(a.destination);
    src.start(t);
  });
}

/** Wax seal snap followed by crisp paper tear. */
export function playRip() {
  const a = primeAudio();
  if (!a) return;
  const now = a.currentTime;

  // Crisp wax crack transient
  const snap = a.createOscillator();
  snap.type = "triangle";
  snap.frequency.setValueAtTime(520, now);
  snap.frequency.exponentialRampToValueAtTime(110, now + 0.06);
  const snapGain = a.createGain();
  snapGain.gain.setValueAtTime(0.24, now);
  snapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
  snap.connect(snapGain).connect(a.destination);
  snap.start(now);
  snap.stop(now + 0.08);

  // Filtered papery tear
  const len = 0.42;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * len), a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const t = i / data.length;
    data[i] = (Math.random() * 2 - 1) * (1 - t) * (Math.random() > 0.8 ? 1 : 0.36);
  }
  const src = a.createBufferSource();
  src.buffer = buf;
  const bp = a.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.setValueAtTime(1750, now + 0.03);
  bp.frequency.exponentialRampToValueAtTime(4600, now + 0.03 + len);
  bp.Q.value = 0.85;
  const g = a.createGain();
  g.gain.value = 0.34;
  src.connect(bp).connect(g).connect(a.destination);
  src.start(now + 0.03);
}

/** Smooth paper-slide swoosh as the card glides out of the envelope. */
export function playGlide() {
  const a = primeAudio();
  if (!a) return;
  const now = a.currentTime;
  const len = 0.52;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * len), a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const p = i / data.length;
    const env = Math.sin(p * Math.PI);
    data[i] = (Math.random() * 2 - 1) * env * 0.35;
  }
  const src = a.createBufferSource();
  src.buffer = buf;
  const bp = a.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.setValueAtTime(650, now);
  bp.frequency.exponentialRampToValueAtTime(2400, now + len);
  bp.Q.value = 1.2;
  const g = a.createGain();
  g.gain.value = 0.22;
  src.connect(bp).connect(g).connect(a.destination);
  src.start(now);
}

/** A bright holiday celesta + silver sleigh-bell shimmer for the reveal moment. */
export function playChime() {
  const a = primeAudio();
  if (!a) return;
  const notes = [1046.5, 1318.5, 1568, 1975.5, 2093, 2637]; // C6 E6 G6 B6 C7 E7
  notes.forEach((f, i) => {
    const t = a.currentTime + i * 0.08;
    for (const [mult, vol] of [
      [1, 0.13],
      [2, 0.04],
      [2.76, 0.032],
    ] as const) {
      const o = a.createOscillator();
      o.type = "sine";
      o.frequency.value = f * mult;
      const g = a.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.55);
      o.connect(g).connect(a.destination);
      o.start(t);
      o.stop(t + 1.65);
    }
  });
}

/** Tiny warm chime pop for reserving/buying gifts when sound is on. */
export function playPop() {
  const a = primeAudio();
  if (!a) return;
  const now = a.currentTime;
  const o = a.createOscillator();
  o.type = "sine";
  o.frequency.setValueAtTime(660, now);
  o.frequency.exponentialRampToValueAtTime(1180, now + 0.11);
  const g = a.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(0.11, now + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
  o.connect(g).connect(a.destination);
  o.start(now);
  o.stop(now + 0.24);
}

/** Soft nostalgic Polar Express brass steam-whistle chord for Draw Night! */
export function playWhistle() {
  const a = primeAudio();
  if (!a) return;
  const now = a.currentTime;
  const freqs = [392, 493.88, 587.33]; // G4 B4 D5 warm train chord
  freqs.forEach((f, idx) => {
    const o = a.createOscillator();
    o.type = "triangle";
    o.frequency.setValueAtTime(f * 0.985, now);
    o.frequency.linearRampToValueAtTime(f, now + 0.14);
    o.frequency.linearRampToValueAtTime(f * 0.992, now + 1.15);
    const lp = a.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1100;
    const g = a.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(idx === 0 ? 0.08 : 0.055, now + 0.12);
    g.gain.setValueAtTime(idx === 0 ? 0.075 : 0.05, now + 0.72);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
    o.connect(lp).connect(g).connect(a.destination);
    o.start(now);
    o.stop(now + 1.3);
  });
}

/** A short buzz on phones that support it (Android). iPhones ignore this quietly. */
export function buzz(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {}
}
