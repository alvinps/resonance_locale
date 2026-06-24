export type Role = "user" | "assistant";

export interface Message {
  id: string;
  role: Role;
  text: string;
  streaming?: boolean;
}

export type Mode = "text" | "voice";

// Server -> client messages on /ws/voice
export type VoiceServerMsg =
  | { type: "transcript"; text: string }
  | { type: "token"; text: string }
  | { type: "audio"; seq: number; format: "wav"; data: string }
  | { type: "done" }
  | { type: "error"; message: string };

export const newId = () =>
  (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2));
