/**
 * Zero-asset ambient focus sound generator using the native Web Audio API.
 * Produces soft rain and warm brown noise procedurally (0 kB audio files).
 */

export type AmbientSoundPreset = 'off' | 'rain' | 'brown';

interface AudioGraph {
  ctx: AudioContext;
  masterGain: GainNode;
  sources: AudioScheduledSourceNode[];
  nodes: AudioNode[];
}

const FADE_IN_SEC = 0.45;
const FADE_OUT_SEC = 0.3;

export function isWebAudioSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  );
}

function createAudioContext(): AudioContext | null {
  if (!isWebAudioSupported()) return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

function createNoiseBuffer(ctx: AudioContext, preset: 'rain' | 'brown'): AudioBuffer {
  const durationSec = 4;
  const sampleRate = ctx.sampleRate || 44100;
  const length = sampleRate * durationSec;
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  if (preset === 'brown') {
    // Classic warm Brownian noise (integrated white noise with gentle leak)
    let lastOut = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = Math.max(-1, Math.min(1, lastOut * 3.2));
    }
  } else {
    // Soft pink-weighted noise (Paul Kellet's approximation) for natural rain texture
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
      b6 = white * 0.115926;
      data[i] = Math.max(-1, Math.min(1, pink));
    }
  }

  return buffer;
}

export class AmbientAudioController {
  private graph: AudioGraph | null = null;
  private preset: AmbientSoundPreset = 'off';
  private volume = 0.35;
  private stopTimer: number | null = null;

  private teardownImmediate(): void {
    if (this.stopTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    if (!this.graph) return;
    const { ctx, sources, nodes } = this.graph;
    this.graph = null;
    sources.forEach((src) => {
      try {
        src.stop();
      } catch {
        // already stopped
      }
      try {
        src.disconnect();
      } catch {
        // ignore
      }
    });
    nodes.forEach((node) => {
      try {
        node.disconnect();
      } catch {
        // ignore
      }
    });
    ctx.close().catch(() => {});
  }

  setVolume(nextVolume: number): void {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(nextVolume) ? nextVolume : 0.35));
    this.volume = clamped;
    if (!this.graph) return;
    const { ctx, masterGain } = this.graph;
    const now = ctx.currentTime;
    try {
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(masterGain.gain.value, now);
      masterGain.gain.linearRampToValueAtTime(clamped * 0.45, now + 0.08);
    } catch {
      // ignore closed context
    }
  }

  start(preset: AmbientSoundPreset, volume = this.volume): boolean {
    if (preset === 'off') {
      this.stop();
      return true;
    }

    if (this.preset === preset && this.graph) {
      this.setVolume(volume);
      return true;
    }

    this.teardownImmediate();
    const ctx = createAudioContext();
    if (!ctx) return false;

    try {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const buffer = createNoiseBuffer(ctx, preset);
      const noiseSource = ctx.createBufferSource();
      noiseSource.buffer = buffer;
      noiseSource.loop = true;

      const masterGain = ctx.createGain();
      const targetGain = Math.max(0, Math.min(1, volume)) * 0.45;
      const now = ctx.currentTime;
      masterGain.gain.setValueAtTime(0, now);
      masterGain.gain.linearRampToValueAtTime(targetGain, now + FADE_IN_SEC);

      const sources: AudioScheduledSourceNode[] = [noiseSource];
      const nodes: AudioNode[] = [noiseSource, masterGain];

      if (preset === 'rain') {
        // Band-shaped soft rain with slow organic swell
        const bandpass = ctx.createBiquadFilter();
        bandpass.type = 'bandpass';
        bandpass.frequency.value = 1150;
        bandpass.Q.value = 0.42;

        const highShelf = ctx.createBiquadFilter();
        highShelf.type = 'highshelf';
        highShelf.frequency.value = 3200;
        highShelf.gain.value = -6;

        const swellGain = ctx.createGain();
        swellGain.gain.value = 0.85;

        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 0.14;
        const lfoDepth = ctx.createGain();
        lfoDepth.gain.value = 0.15;

        lfo.connect(lfoDepth);
        lfoDepth.connect(swellGain.gain);
        lfo.start();

        noiseSource.connect(bandpass);
        bandpass.connect(highShelf);
        highShelf.connect(swellGain);
        swellGain.connect(masterGain);
        masterGain.connect(ctx.destination);

        sources.push(lfo);
        nodes.push(bandpass, highShelf, swellGain, lfo, lfoDepth);
      } else {
        // Warm low-passed brown noise for deep focus
        const lowpass = ctx.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.frequency.value = 420;
        lowpass.Q.value = 0.7;

        noiseSource.connect(lowpass);
        lowpass.connect(masterGain);
        masterGain.connect(ctx.destination);

        nodes.push(lowpass);
      }

      noiseSource.start();
      this.preset = preset;
      this.volume = Math.max(0, Math.min(1, volume));
      this.graph = { ctx, masterGain, sources, nodes };
      return true;
    } catch {
      ctx.close().catch(() => {});
      this.preset = 'off';
      this.graph = null;
      return false;
    }
  }

  stop(): void {
    this.preset = 'off';
    if (!this.graph) return;
    if (this.stopTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    const { ctx, masterGain } = this.graph;
    try {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(masterGain.gain.value, now);
      masterGain.gain.linearRampToValueAtTime(0, now + FADE_OUT_SEC);
      this.stopTimer = window.setTimeout(() => {
        this.teardownImmediate();
      }, Math.round(FADE_OUT_SEC * 1000) + 60);
    } catch {
      this.teardownImmediate();
    }
  }

  dispose(): void {
    this.preset = 'off';
    this.teardownImmediate();
  }
}
