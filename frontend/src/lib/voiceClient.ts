import { MicVAD } from "@ricky0123/vad-web";
import type { VoiceServerMsg } from "../types";
import { AudioPlayer, base64ToArrayBuffer } from "./audioPlayer";

export interface VoiceHandlers {
  onTranscript: (text: string) => void;
  onToken: (text: string) => void;
  onTurnDone: () => void;
  onError: (message: string) => void;
  onListeningChange: (listening: boolean) => void; // user speaking
  onSpeakingChange: (speaking: boolean) => void; // assistant audio playing
}

const SAMPLE_RATE = 16000; // MicVAD emits 16kHz mono float32

// Treat >4s of continuous silence as the end of the user's utterance, so a
// pause mid-thought doesn't cut them off. The Silero v5 model runs at 512
// samples/frame (32ms) over 16kHz audio, so 4s ≈ 125 redemption frames.
const SILENCE_END_MS = 4000;
const V5_FRAME_SAMPLES = 512;
const REDEMPTION_FRAMES = Math.round(
  (SILENCE_END_MS / 1000) * (SAMPLE_RATE / V5_FRAME_SAMPLES),
);

/**
 * Drives a full hands-free voice turn: browser-side Silero VAD captures and
 * endpoints speech, raw PCM16 is streamed to /ws/voice, and the server's
 * transcript/token/audio frames are dispatched. Barge-in: when the user
 * starts speaking, playback is cut and the in-flight turn is cancelled.
 */
export class VoiceClient {
  private ws?: WebSocket;
  private vad?: MicVAD;
  private player: AudioPlayer;
  private h: VoiceHandlers;
  private model: string | null;
  private voice: string | null;

  constructor(
    handlers: VoiceHandlers,
    model: string | null = null,
    voice: string | null = null,
  ) {
    this.h = handlers;
    this.model = model;
    this.voice = voice;
    this.player = new AudioPlayer(handlers.onSpeakingChange);
  }

  /** Switch the LLM mid-session (sent to the server as a config update). */
  setModel(model: string): void {
    this.model = model;
    this.send({ type: "config", model });
  }

  /** Switch the TTS voice mid-session. */
  setVoice(voice: string): void {
    this.voice = voice;
    this.send({ type: "config", voice });
  }

  async start(): Promise<void> {
    await this.player.resume();
    await this.openSocket();
    this.vad = await MicVAD.new({
      model: "v5",
      baseAssetPath: "/vad/",
      onnxWASMBasePath: "/vad/",
      frameSamples: V5_FRAME_SAMPLES,
      redemptionFrames: REDEMPTION_FRAMES, // end utterance after ~4s silence
      onSpeechStart: () => {
        // Barge-in: stop the assistant and cancel its current turn.
        this.player.stop();
        this.send({ type: "barge_in" });
        this.h.onListeningChange(true);
      },
      onSpeechEnd: (audio: Float32Array) => {
        this.h.onListeningChange(false);
        this.sendUtterance(audio);
      },
    });
    this.vad.start();
  }

  stop(): void {
    this.vad?.pause();
    this.vad?.destroy?.();
    this.vad = undefined;
    this.player.stop();
    this.ws?.close();
    this.ws = undefined;
  }

  /** Pause the mic and immediately silence the assistant / cancel its turn. */
  pauseListening(): void {
    this.vad?.pause();
    this.player.stop();
    this.send({ type: "barge_in" });
  }

  /** Resume capturing speech. */
  resumeListening(): void {
    this.vad?.start();
  }

  private openSocket(): Promise<void> {
    return new Promise((resolve, reject) => {
      const proto = location.protocol === "https:" ? "wss" : "ws";
      const ws = new WebSocket(`${proto}://${location.host}/ws/voice`);
      ws.binaryType = "arraybuffer";
      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: "config",
            sample_rate: SAMPLE_RATE,
            model: this.model || undefined,
            voice: this.voice || undefined,
          }),
        );
        resolve();
      };
      ws.onerror = () => reject(new Error("voice socket failed"));
      ws.onclose = () => this.h.onSpeakingChange(false);
      ws.onmessage = (ev) => this.onMessage(ev);
      this.ws = ws;
    });
  }

  private onMessage(ev: MessageEvent): void {
    let msg: VoiceServerMsg;
    try {
      msg = JSON.parse(ev.data);
    } catch {
      return;
    }
    switch (msg.type) {
      case "transcript":
        this.h.onTranscript(msg.text);
        break;
      case "token":
        this.h.onToken(msg.text);
        break;
      case "audio":
        void this.player.enqueue(base64ToArrayBuffer(msg.data));
        break;
      case "done":
        this.h.onTurnDone();
        break;
      case "error":
        this.h.onError(msg.message);
        break;
    }
  }

  private sendUtterance(audio: Float32Array): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const pcm = floatToPcm16(audio);
    this.ws.send(pcm.buffer);
    this.send({ type: "end_utterance" });
  }

  private send(obj: unknown): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(obj));
    }
  }
}

function floatToPcm16(input: Float32Array): Int16Array {
  const out = new Int16Array(input.length);
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}
