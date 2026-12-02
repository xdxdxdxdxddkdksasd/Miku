let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playTone(freq: number, duration: number, type: OscillatorType = 'sine', gainValue = 0.04, delay = 0) {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  } catch {
    // ignore Web Audio block prior to user gesture
  }
}

export function playMessageSound() {
  playTone(659.25, 0.14, 'triangle', 0.045, 0);
  playTone(880, 0.22, 'sine', 0.04, 0.09);
}

export function playTicketSound() {
  playTone(523.25, 0.14, 'triangle', 0.045, 0);
  playTone(659.25, 0.14, 'triangle', 0.04, 0.1);
  playTone(1046.5, 0.24, 'sine', 0.04, 0.2);
}

export function playSnakeEatSound(isBonus = false) {
  if (isBonus) {
    playTone(783.99, 0.09, 'sine', 0.04, 0);
    playTone(1046.5, 0.14, 'sine', 0.04, 0.07);
  } else {
    playTone(587.33, 0.09, 'sine', 0.035, 0);
  }
}

export function playSnakeOverSound() {
  playTone(349.23, 0.14, 'triangle', 0.04, 0);
  playTone(261.63, 0.24, 'triangle', 0.035, 0.12);
}
