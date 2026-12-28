/**
 * Optional background music from a file in `public/`. It starts only with
 * `start`, the tap on π; if the file is missing or refused, `onChange(false)` leaves the
 * synthesised soundscape in charge.
 */
export class Music {
  private player: HTMLAudioElement | null = null;
  private muted = false;
  private hidden = false;
  /** true from the tap on π until the landing screen returns */
  private started = false;

  private readonly src: string;
  private readonly onChange: (playing: boolean) => void;
  private readonly create: (src: string) => HTMLAudioElement;

  constructor(
    src: string,
    onChange: (playing: boolean) => void,
    create: (src: string) => HTMLAudioElement = (url) => new Audio(url),
  ) {
    this.src = src;
    this.onChange = onChange;
    this.create = create;
  }

  /** Call from the tap on π. The piece begins at the top every time. */
  start() {
    this.started = true;
    if (!this.src) return;
    if (!this.player) {
      this.player = this.create(this.src);
      this.player.loop = true;
      this.player.volume = 0.6;
    } else {
      this.player.currentTime = 0;
    }
    this.sync();
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    this.sync();
  }

  /** Back on the landing screen: quiet until π is tapped again. */
  stop() {
    this.started = false;
    this.player?.pause();
    this.onChange(false);
  }

  setHidden(hidden: boolean) {
    this.hidden = hidden;
    this.sync();
  }

  dispose() {
    this.player?.pause();
    this.player = null;
    this.started = false;
  }

  private sync() {
    const player = this.player;
    if (!player || !this.started) return;
    if (this.muted || this.hidden) return player.pause();
    player.play().then(
      // `stop` may have come while the file was still loading.
      () => this.onChange(this.started),
      () => this.onChange(false),
    );
  }
}
