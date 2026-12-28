/**
 * The soundscape, synthesised with the Web Audio API: no files to load. Every
 * voice is scheduled on the audio clock, so there are no timers to clean up.
 *
 * Nothing is heard until `unlock`, which must be called from a user gesture.
 * `prepare` may open the (suspended) audio context earlier, because doing that
 * can block the page for a moment, which would otherwise land on the click.
 */

export type Cue = "landing" | "activate" | "digits" | "bloom" | "rose";

/** Overall level. The layers themselves are quieter still. */
const LEVEL = 0.5;
/** Seconds to cross from one layer to the next */
const CROSSFADE = 1.8;
/** D major with an added ninth: D3, A3, D4, F#4, A4, E5 */
const CHORD = [146.83, 220, 293.66, 369.99, 440, 659.25];
const CHIMES = [1174.66, 1318.51, 1479.98, 1760, 2349.32];

interface Layer {
  gain: GainNode;
  sources: AudioScheduledSourceNode[];
}

export class SoundScape {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private layer: Layer | null = null;
  private muted = false;
  /** true while a music file is playing in place of these sounds */
  private replaced = false;
  /** true once the visitor has interacted */
  private allowed = false;
  private cue: Cue = "landing";

  private readonly create: () => AudioContext;

  constructor(create: () => AudioContext = () => new AudioContext()) {
    this.create = create;
  }

  /** Opens the audio context without making a sound. Safe to repeat. */
  prepare() {
    if (this.context) return;
    try {
      this.context = this.create();
    } catch {
      return; // No audio on this device: the experience carries on silently.
    }
    this.master = this.context.createGain();
    this.master.gain.value = this.replaced ? 0 : LEVEL;
    this.master.connect(this.context.destination);
  }

  /** Call from a click or key press. Safe to repeat. */
  unlock() {
    if (this.muted) return;
    this.prepare();
    if (!this.context) return;
    this.allowed = true;
    if (!this.layer) this.start(this.cue);
    void this.context.resume();
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (!muted) this.unlock();
    this.level();
  }

  setReplaced(replaced: boolean) {
    this.replaced = replaced;
    this.level();
  }

  private level() {
    const { context, master } = this;
    if (!context || !master) return;
    master.gain.cancelScheduledValues(context.currentTime);
    const level = this.muted || this.replaced ? 0 : LEVEL;
    master.gain.setTargetAtTime(level, context.currentTime, 0.12);
  }

  /** Moves to the sound of a new stage. Before `unlock`, only remembers it. */
  play(cue: Cue) {
    if (cue === this.cue) return;
    this.cue = cue;
    if (this.allowed) this.start(cue);
  }

  /** Stops the clock while the page is hidden. */
  setHidden(hidden: boolean) {
    if (this.allowed) void (hidden ? this.context?.suspend() : this.context?.resume());
  }

  dispose() {
    void this.context?.close();
    this.context = this.master = this.layer = null;
    this.allowed = false;
  }

  private start(cue: Cue) {
    const context = this.context!;
    const now = context.currentTime;

    const previous = this.layer;
    if (previous) {
      previous.gain.gain.cancelScheduledValues(now);
      previous.gain.gain.setTargetAtTime(0, now, CROSSFADE / 4);
      for (const source of previous.sources) source.stop(now + CROSSFADE);
    }

    const gain = context.createGain();
    gain.gain.value = 1;
    gain.connect(this.master!);
    const layer: Layer = { gain, sources: [] };
    this.layer = layer;

    if (cue === "landing") this.pad(layer, CHORD.slice(0, 2), 0.05, 4, 500);
    if (cue === "activate") {
      this.pad(layer, CHORD.slice(0, 3), 0.04, 2, 700);
      [587.33, 880, 1174.66].forEach((f, i) => this.bell(layer, f, now + i * 0.09, 0.07, 2.4));
    }
    if (cue === "digits") {
      this.pad(layer, CHORD.slice(0, 3), 0.035, 2, 900);
      // A scatter of small glassy notes while the digits stream out.
      for (let i = 0; i < 22; i++) {
        this.bell(layer, CHIMES[(i * 3) % CHIMES.length], now + 0.2 + i * 0.23, 0.018, 1.2);
      }
    }
    if (cue === "bloom") {
      // A slow swell that opens up as the petals close.
      this.pad(layer, CHORD, 0.04, 6.5, 2200);
      for (let i = 0; i < 10; i++) {
        this.bell(layer, CHIMES[i % CHIMES.length], now + 3 + i * 0.45, 0.014, 1.8);
      }
    }
    if (cue === "rose") this.pad(layer, [CHORD[0], CHORD[1], CHORD[3], CHORD[5]], 0.03, 3, 900);
  }

  /** Sustained notes that fade in and drift gently. */
  private pad(layer: Layer, notes: number[], level: number, attack: number, brightness: number) {
    const context = this.context!;
    const now = context.currentTime;
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(brightness * 0.35, now);
    filter.frequency.linearRampToValueAtTime(brightness, now + attack);
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(level, now + attack);
    filter.connect(envelope).connect(layer.gain);

    notes.forEach((note, i) => {
      const voice = context.createOscillator();
      voice.type = i < 2 ? "sine" : "triangle";
      voice.frequency.value = note;
      voice.detune.value = (i % 2 ? 1 : -1) * 4;
      voice.connect(filter);
      voice.start(now);
      layer.sources.push(voice);
    });
  }

  /** A soft struck note with a long decay. */
  private bell(layer: Layer, note: number, at: number, level: number, decay: number) {
    const context = this.context!;
    const voice = context.createOscillator();
    const envelope = context.createGain();
    voice.type = "sine";
    voice.frequency.value = note;
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(level, at + 0.02);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    voice.connect(envelope).connect(layer.gain);
    voice.start(at);
    voice.stop(at + decay);
    layer.sources.push(voice);
  }
}
