/**
 * Gapless sequential playback queue built on Web Audio.
 *
 * Each enqueued WAV is decoded and scheduled to start exactly when the
 * previous clip ends, so sentence-by-sentence TTS plays as one continuous
 * stream. stop() cuts everything immediately (used for barge-in).
 */
export class AudioPlayer {
  private ctx: AudioContext;
  private sources = new Set<AudioBufferSourceNode>();
  private nextStart = 0;
  private onStateChange?: (playing: boolean) => void;

  constructor(onStateChange?: (playing: boolean) => void) {
    this.ctx = new AudioContext();
    this.onStateChange = onStateChange;
  }

  /** Resume the context (must be called from a user gesture). */
  async resume(): Promise<void> {
    if (this.ctx.state === "suspended") await this.ctx.resume();
  }

  get playing(): boolean {
    return this.sources.size > 0;
  }

  async enqueue(wav: ArrayBuffer): Promise<void> {
    let buffer: AudioBuffer;
    try {
      buffer = await this.ctx.decodeAudioData(wav);
    } catch {
      return; // skip undecodable chunk
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.ctx.destination);

    const now = this.ctx.currentTime;
    const startAt = Math.max(now, this.nextStart);
    src.start(startAt);
    this.nextStart = startAt + buffer.duration;

    const wasIdle = this.sources.size === 0;
    this.sources.add(src);
    if (wasIdle) this.onStateChange?.(true);

    src.onended = () => {
      this.sources.delete(src);
      if (this.sources.size === 0) {
        this.nextStart = 0;
        this.onStateChange?.(false);
      }
    };
  }

  stop(): void {
    for (const src of this.sources) {
      try {
        src.onended = null;
        src.stop();
      } catch {
        /* already stopped */
      }
    }
    const was = this.sources.size > 0;
    this.sources.clear();
    this.nextStart = 0;
    if (was) this.onStateChange?.(false);
  }
}

/** Decode a base64 string into an ArrayBuffer. */
export function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}
