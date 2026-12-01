/**
 * Sounds for the contact board, all synthesised with the Web Audio API (no audio files):
 * drum hits, short random samples, a radio-tuning hiss for the dial and a voice recorder whose
 * playback goes through distortion + echo at a speed set by the slider.
 */
export class BoardAudio {
  private context: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  private muted = false;

  // Radio dial
  private tuning: { source: AudioBufferSourceNode; filter: BiquadFilterNode; whistle: OscillatorNode; gain: GainNode } | null =
    null;

  // Recorder
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private recording: AudioBuffer | null = null;
  private playbackRate = 1;

  private drumStep = 0;
  private static readonly DRUM_PATTERN = [
    'cowbell', 'open', 'clap', 'open',
    'kick', 'open', 'clap', 'open',
    'kick', 'open', 'clap', 'closed',
    'kick', 'open', 'clap', 'open',
    'kick', 'open', 'clap', 'open',
  ] as const;

  get isMuted(): boolean {
    return this.muted;
  }

  get hasRecording(): boolean {
    return this.recording !== null;
  }

  get isRecording(): boolean {
    return this.recorder?.state === 'recording';
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopTuning();
    }
    return this.muted;
  }

  /** 0–100 from the slider → playback speed 0.5×–2× (as on the original board). */
  setSpeed(value: number): void {
    this.playbackRate = 0.5 + (value / 100) * 1.5;
  }

  // ── Drum ───────────────────────────────────────────────────────────────
  nextDrum(): void {
    const ctx = this.ready();
    if (!ctx) {
      return;
    }
    const hit = BoardAudio.DRUM_PATTERN[this.drumStep];
    this.drumStep = (this.drumStep + 1) % BoardAudio.DRUM_PATTERN.length;
    const t = ctx.currentTime;
    switch (hit) {
      case 'kick':
        this.kick(ctx, t);
        break;
      case 'clap':
        this.clap(ctx, t);
        break;
      case 'cowbell':
        this.cowbell(ctx, t);
        break;
      case 'open':
        this.hat(ctx, t, 0.32);
        break;
      default:
        this.hat(ctx, t, 0.06);
    }
  }

  // ── Sample: one of three short random phrases ─────────────────────────
  randomSample(): void {
    const ctx = this.ready();
    if (!ctx) {
      return;
    }
    const t = ctx.currentTime;
    const phrases: readonly (readonly [number, number, OscillatorType])[][] = [
      // rising "science" arpeggio
      [[523.25, 0, 'square'], [659.25, 0.09, 'square'], [783.99, 0.18, 'square'], [1046.5, 0.27, 'square']],
      // laser zap
      [[1600, 0, 'sawtooth']],
      // two-tone "boop beep"
      [[392, 0, 'triangle'], [784, 0.16, 'triangle'], [587.33, 0.32, 'triangle']],
    ];
    const pick = Math.floor(Math.random() * phrases.length);
    for (const [freq, delay, type] of phrases[pick]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t + delay);
      if (pick === 1) {
        osc.frequency.exponentialRampToValueAtTime(90, t + delay + 0.45);
      }
      gain.gain.setValueAtTime(0.0001, t + delay);
      gain.gain.exponentialRampToValueAtTime(0.16, t + delay + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + delay + (pick === 1 ? 0.5 : 0.16));
      osc.connect(gain).connect(ctx.destination);
      osc.start(t + delay);
      osc.stop(t + delay + 0.55);
    }
  }

  // ── Dial: radio tuning hiss whose pitch follows the knob angle ─────────
  startTuning(angle: number): void {
    const ctx = this.ready();
    if (!ctx || this.tuning) {
      return;
    }
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer(ctx);
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 6;
    const whistle = ctx.createOscillator();
    whistle.type = 'sine';
    const whistleGain = ctx.createGain();
    whistleGain.gain.value = 0.035;
    const gain = ctx.createGain();
    gain.gain.value = 0.22;
    source.connect(filter).connect(gain);
    whistle.connect(whistleGain).connect(gain);
    gain.connect(ctx.destination);
    source.start();
    whistle.start();
    this.tuning = { source, filter, whistle, gain };
    this.tune(angle);
  }

  tune(angle: number): void {
    if (!this.tuning || !this.context) {
      return;
    }
    const share = (((angle % 360) + 360) % 360) / 360;
    const t = this.context.currentTime;
    this.tuning.filter.frequency.setTargetAtTime(300 + share * 4200, t, 0.02);
    // A station "comes in" around three spots on the dial.
    const station = Math.min(...[0.18, 0.52, 0.83].map((s) => Math.abs(share - s)));
    this.tuning.whistle.frequency.setTargetAtTime(600 + station * 9000, t, 0.02);
  }

  stopTuning(): void {
    if (!this.tuning || !this.context) {
      return;
    }
    const { source, whistle, gain } = this.tuning;
    const t = this.context.currentTime;
    gain.gain.setTargetAtTime(0, t, 0.03);
    source.stop(t + 0.15);
    whistle.stop(t + 0.15);
    this.tuning = null;
  }

  // ── Recorder ──────────────────────────────────────────────────────────
  /** Starts recording from the microphone. Resolves false when the browser or the visitor says no. */
  async startRecording(): Promise<boolean> {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.chunks = [];
      this.recorder = new MediaRecorder(stream);
      this.recorder.ondataavailable = (event) => this.chunks.push(event.data);
      this.recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const ctx = this.ensureContext();
        try {
          const data = await new Blob(this.chunks, { type: this.recorder?.mimeType }).arrayBuffer();
          this.recording = await ctx.decodeAudioData(data);
        } catch {
          this.recording = null;
        }
      };
      this.recorder.start();
      return true;
    } catch {
      return false;
    }
  }

  stopRecording(): void {
    if (this.recorder?.state === 'recording') {
      this.recorder.stop();
    }
  }

  playRecording(): void {
    const ctx = this.ready();
    if (!ctx || !this.recording) {
      return;
    }
    const source = ctx.createBufferSource();
    source.buffer = this.recording;
    source.playbackRate.value = this.playbackRate;

    const distortion = ctx.createWaveShaper();
    distortion.curve = distortionCurve(400);
    distortion.oversample = '4x';

    const delay1 = ctx.createDelay();
    delay1.delayTime.value = 0.2;
    const feedback1 = ctx.createGain();
    feedback1.gain.value = 0.4;
    const delay2 = ctx.createDelay();
    delay2.delayTime.value = 0.4;
    const feedback2 = ctx.createGain();
    feedback2.gain.value = 0.3;
    const out = ctx.createGain();
    out.gain.value = 0.8;

    source.connect(distortion);
    distortion.connect(out);
    distortion.connect(delay1);
    delay1.connect(feedback1).connect(delay1);
    delay1.connect(delay2);
    delay2.connect(feedback2).connect(delay2);
    delay1.connect(out);
    delay2.connect(out);
    out.connect(ctx.destination);
    source.start();
  }

  dispose(): void {
    this.stopTuning();
    this.stopRecording();
    void this.context?.close();
    this.context = null;
  }

  // ── Internals ─────────────────────────────────────────────────────────
  private ready(): AudioContext | null {
    if (this.muted) {
      return null;
    }
    return this.ensureContext();
  }

  private ensureContext(): AudioContext {
    if (!this.context) {
      this.context = new AudioContext();
    }
    if (this.context.state === 'suspended') {
      void this.context.resume();
    }
    return this.context;
  }

  private noiseBuffer(ctx: AudioContext): AudioBuffer {
    if (!this.noise) {
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noise = buffer;
    }
    return this.noise;
  }

  private kick(ctx: AudioContext, t: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.35);
    gain.gain.setValueAtTime(0.9, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.42);
  }

  private hat(ctx: AudioContext, t: number, length: number): void {
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 7000;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.25, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(t);
    source.stop(t + length + 0.02);
  }

  private clap(ctx: AudioContext, t: number): void {
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1500;
    filter.Q.value = 0.8;
    filter.connect(ctx.destination);
    for (const offset of [0, 0.012, 0.024]) {
      const source = ctx.createBufferSource();
      source.buffer = this.noiseBuffer(ctx);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.5, t + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, t + offset + (offset === 0.024 ? 0.18 : 0.02));
      source.connect(gain).connect(filter);
      source.start(t + offset);
      source.stop(t + offset + 0.2);
    }
  }

  private cowbell(ctx: AudioContext, t: number): void {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 800;
    gain.connect(filter).connect(ctx.destination);
    for (const freq of [540, 800]) {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = freq;
      osc.connect(gain);
      osc.start(t);
      osc.stop(t + 0.36);
    }
  }
}

function distortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const samples = 44100;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}
