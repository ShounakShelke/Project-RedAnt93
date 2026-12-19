import gsap from 'gsap';

/** Subtle synthesized chime using Web Audio API (no external audio files) */
export function playChime(type: 'pop' | 'success' | 'streak' = 'pop') {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (type === 'pop') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.08);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (type === 'success') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.09);
      osc.frequency.setValueAtTime(783.99, now + 0.18);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.start(now);
      osc.stop(now + 0.45);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(554.37, now + 0.08);
      osc.frequency.setValueAtTime(659.25, now + 0.16);
      osc.frequency.setValueAtTime(880, now + 0.24);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.start(now);
      osc.stop(now + 0.58);
    }
    setTimeout(() => ctx.close().catch(() => {}), 700);
  } catch {
    // Ignore autoplay restrictions
  }
}

/** GSAP particle burst confetti celebrating skill completion / streaks */
export function spawnConfettiBurst(originEl?: HTMLElement | null, count = 26) {
  if (typeof document === 'undefined') return;
  const rect = originEl?.getBoundingClientRect();
  const cx = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
  const cy = rect ? rect.top + rect.height / 2 : window.innerHeight * 0.35;

  const colors = ['#8ceaef', '#2e4ad1', '#f7d37b', '#cf386d', '#34d399', '#ff8a00', '#a78bfa'];

  for (let i = 0; i < count; i++) {
    const dot = document.createElement('div');
    dot.style.position = 'fixed';
    dot.style.left = `${cx}px`;
    dot.style.top = `${cy}px`;
    dot.style.width = `${6 + Math.random() * 6}px`;
    dot.style.height = `${6 + Math.random() * 6}px`;
    dot.style.borderRadius = i % 2 === 0 ? '99px' : '2px';
    dot.style.background = colors[i % colors.length];
    dot.style.pointerEvents = 'none';
    dot.style.zIndex = '200';
    document.body.appendChild(dot);

    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const dist = 70 + Math.random() * 140;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist - 40;

    gsap.to(dot, {
      x: dx,
      y: dy,
      rotation: (Math.random() - 0.5) * 540,
      scale: 0.2,
      opacity: 0,
      duration: 0.85 + Math.random() * 0.35,
      ease: 'power3.out',
      onComplete: () => dot.remove(),
    });
  }
}

/** Procedural Brown Noise generator for Phone-Free Deep Focus */
class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;
  private gain: GainNode | null = null;
  public active = false;

  toggle(volume = 0.09): boolean {
    if (this.active) {
      this.stop();
      return false;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      const bufferSize = 2 * this.ctx.sampleRate;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = output[i];
        output[i] *= 3.5;
      }
      this.source = this.ctx.createBufferSource();
      this.source.buffer = noiseBuffer;
      this.source.loop = true;

      this.gain = this.ctx.createGain();
      this.gain.gain.value = volume;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;

      this.source.connect(filter);
      filter.connect(this.gain);
      this.gain.connect(this.ctx.destination);
      this.source.start();
      this.active = true;
      return true;
    } catch {
      return false;
    }
  }

  stop() {
    try {
      this.source?.stop();
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.source = null;
    this.ctx = null;
    this.gain = null;
    this.active = false;
  }
}

export const ambientAudio = new AmbientAudioEngine();
