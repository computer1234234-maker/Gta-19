export const RADIO_STATIONS = [
  { id: 'off', name: 'Выкл', bpm: 0 },
  { id: 'night', name: 'Ночная Волна FM', bpm: 108 },
  { id: 'retro', name: 'Ретро-Драйв 2001', bpm: 124 },
  { id: 'noir', name: 'Тихий Эфир', bpm: 84 },
] as const;

/**
 * Zero-dependency procedural Web Audio foley + FM radio synthesizer.
 */
export class GameAudio {
  private ctx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private screechGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private radioIdx = 0;
  private lastRadioBeat = -1;
  private muted = false;

  public getRadioName(): string {
    return RADIO_STATIONS[this.radioIdx].name;
  }

  public getRadioIndex(): number {
    return this.radioIdx;
  }

  public cycleRadio(): string {
    this.unlock();
    this.radioIdx = (this.radioIdx + 1) % RADIO_STATIONS.length;
    this.lastRadioBeat = -1;
    return RADIO_STATIONS[this.radioIdx].name;
  }

  public unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      // Continuous engine hum dual oscillators
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 280;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(filter);
      this.engineOsc2.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();
      this.engineOsc2.start();

      // Continuous police siren oscillator
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'triangle';
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenOsc.connect(this.sirenGain);
      this.sirenGain.connect(this.ctx.destination);
      this.sirenOsc.start();

      // Shared white-noise buffer for tire screech & ambient rain
      const bufSize = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

      const screechSrc = this.ctx.createBufferSource();
      screechSrc.buffer = noiseBuf;
      screechSrc.loop = true;
      const screechFilter = this.ctx.createBiquadFilter();
      screechFilter.type = 'bandpass';
      screechFilter.frequency.value = 1480;
      screechFilter.Q.value = 6.5;
      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0;
      screechSrc.connect(screechFilter);
      screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.ctx.destination);
      screechSrc.start();

      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = noiseBuf;
      rainSrc.loop = true;
      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'lowpass';
      rainFilter.frequency.value = 920;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.ctx.destination);
      rainSrc.start();
    } catch {
      // Audio unavailable in headless browser
    }
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (m) {
      this.stopContinuous();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public stopContinuous() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.engineGain?.gain.setTargetAtTime(0, now, 0.08);
    this.sirenGain?.gain.setTargetAtTime(0, now, 0.08);
    this.screechGain?.gain.setTargetAtTime(0, now, 0.05);
    this.rainGain?.gain.setTargetAtTime(0, now, 0.14);
  }

  public updateLoops(
    inVehicle: boolean,
    speedRatio: number,
    sirenIntensity: number,
    timeSec: number,
    drifting = false,
    raining = false,
    vehiclePitchMult = 1.0,
  ) {
    if (!this.ctx || this.muted) {
      this.stopContinuous();
      return;
    }
    const now = this.ctx.currentTime;
    if (this.engineOsc && this.engineOsc2 && this.engineGain) {
      const targetGain = inVehicle ? 0.028 + Math.min(1.2, speedRatio) * 0.036 : 0;
      const baseFreq = (48 + Math.min(1.4, speedRatio) * 116) * vehiclePitchMult;
      this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.05);
      this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.05);
      this.engineGain.gain.setTargetAtTime(targetGain, now, 0.07);
    }
    if (this.sirenOsc && this.sirenGain) {
      const targetGain = sirenIntensity > 0 ? Math.min(0.035, sirenIntensity * 0.035) : 0;
      const wailFreq = 640 + Math.sin(timeSec * 5.2) * 210;
      this.sirenOsc.frequency.setTargetAtTime(wailFreq, now, 0.03);
      this.sirenGain.gain.setTargetAtTime(targetGain, now, 0.09);
    }
    if (this.screechGain) {
      this.screechGain.gain.setTargetAtTime(drifting && inVehicle ? 0.045 : 0, now, 0.04);
    }
    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(raining ? 0.028 : 0, now, 0.2);
    }

    // Subtle procedural FM radio synthwave bassline pulse
    const station = RADIO_STATIONS[this.radioIdx];
    if (station.bpm > 0 && inVehicle) {
      const beatSec = 60 / station.bpm / 2;
      const beatIdx = Math.floor(timeSec / beatSec);
      if (beatIdx !== this.lastRadioBeat) {
        this.lastRadioBeat = beatIdx;
        const scales: Record<string, number[]> = {
          night: [55, 55, 65.41, 73.42, 49, 49, 65.41, 61.74],
          retro: [65.41, 65.41, 77.78, 87.31, 58.27, 58.27, 77.78, 73.42],
          noir: [49, 0, 58.27, 0, 44, 0, 55, 52],
        };
        const seq = scales[station.id] || [];
        const freq = seq[beatIdx % seq.length];
        if (freq > 0) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = station.id === 'retro' ? 'sawtooth' : 'triangle';
          const lp = this.ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = station.id === 'retro' ? 620 : 380;
          osc.frequency.setValueAtTime(freq, now);
          g.gain.setValueAtTime(0.032, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + beatSec * 0.85);
          osc.connect(lp);
          lp.connect(g);
          g.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + beatSec * 0.9);
        }
      }
    }
  }

  public playBoostWhoosh() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.34);
    g.gain.setValueAtTime(0.05, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playDoorSlam() {
    this.playThud(110, 0.14, 0.18);
  }

  public playGunshot(isRifle = false) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Crisp percussive crack (sharper and punchier for SWAT carbines)
    const dur = isRifle ? 0.17 : 0.13;
    const bufSize = Math.floor(this.ctx.sampleRate * dur);
    const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      const env = Math.pow(1 - i / bufSize, isRifle ? 1.9 : 2.35);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isRifle ? 2100 : 1600, now);
    bp.frequency.exponentialRampToValueAtTime(isRifle ? 360 : 440, now + dur);
    bp.Q.value = isRifle ? 0.72 : 0.95;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(isRifle ? 0.32 : 0.25, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);

    // Sub punch body
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = isRifle ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isRifle ? 155 : 195, now);
    osc.frequency.exponentialRampToValueAtTime(isRifle ? 36 : 48, now + (isRifle ? 0.11 : 0.085));
    og.gain.setValueAtTime(isRifle ? 0.24 : 0.2, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + (isRifle ? 0.12 : 0.095));
    osc.connect(og);
    og.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + (isRifle ? 0.13 : 0.1));
  }

  public playReload() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const clicks = [0, 0.14];
    for (const offset of clicks) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      const t = now + offset;
      osc.frequency.setValueAtTime(offset === 0 ? 780 : 1220, t);
      osc.frequency.exponentialRampToValueAtTime(offset === 0 ? 420 : 680, t + 0.045);
      g.gain.setValueAtTime(0.055, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.06);
    }
  }

  public playPhoneClick() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.04);
    g.gain.setValueAtTime(0.045, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playCrash(intensity: number, withGlass = false) {
    const k = Math.max(0.2, Math.min(1, intensity));
    this.playThud(78, 0.24 * k, 0.26 * k);
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = 0.14 + 0.14 * k;
    const bufSize = Math.floor(this.ctx.sampleRate * dur);
    const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

    const src = this.ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(withGlass ? 2600 : 720, now);
    filter.Q.value = withGlass ? 2.8 : 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime((withGlass ? 0.14 : 0.11) * k, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  public playExplosion() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Deep sub-bass boom
    this.playThud(92, 0.55, 0.38);

    // Filtered roaring fireball blast
    const dur = 0.85;
    const bufSize = Math.floor(this.ctx.sampleRate * dur);
    const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

    const src = this.ctx.createBufferSource();
    src.buffer = noiseBuf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(980, now);
    lp.frequency.exponentialRampToValueAtTime(110, now + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.04);
  }

  public playPunch() {
    this.playThud(155, 0.11, 0.16);
  }

  public playPickup() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playHorn() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    for (const f of [340, 425]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.055, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    }
  }

  public playDefeatSting() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [240, 210, 175];
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sawtooth';
      const t = now + i * 0.18;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(g);
      g.connect(this.ctx!.destination);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  private playThud(freq: number, dur: number, gainPeak: number) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const jitter = 0.92 + Math.random() * 0.16;
    osc.frequency.setValueAtTime(freq * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + dur);
    g.gain.setValueAtTime(gainPeak, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.04);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.06);
  }

  public dispose() {
    this.stopContinuous();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
