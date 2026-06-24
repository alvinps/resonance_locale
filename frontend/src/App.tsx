import { useEffect, useRef, useState } from "react";
import { Header } from "./components/Header";
import { MessageList } from "./components/MessageList";
import { Composer } from "./components/Composer";
import { VoiceOrb } from "./components/VoiceOrb";
import { AudioPlayer } from "./lib/audioPlayer";
import { fetchTts, streamChat } from "./lib/sse";
import { VoiceClient } from "./lib/voiceClient";
import { newId, type Message, type Mode } from "./types";

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [mode, setMode] = useState<Mode>("text");
  const [speak, setSpeak] = useState(false);
  const [busy, setBusy] = useState(false); // text turn in flight
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [status, setStatus] = useState("text mode");

  const voiceRef = useRef<VoiceClient | null>(null);
  const playerRef = useRef<AudioPlayer | null>(null);
  const assistantIdRef = useRef<string | null>(null);

  // --- helpers to mutate the transcript ---
  const addMessage = (role: Message["role"], text: string, streaming = false) => {
    const id = newId();
    setMessages((prev) => [...prev, { id, role, text, streaming }]);
    return id;
  };
  const appendToMessage = (id: string, chunk: string) =>
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, text: m.text + chunk } : m)),
    );
  const finishMessage = (id: string) =>
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, streaming: false } : m)),
    );

  // ---------------- text mode ----------------
  const sendText = (text: string) => {
    addMessage("user", text);
    const history: Message[] = [
      ...messages,
      { id: "tmp", role: "user", text },
    ];
    const assistantId = addMessage("assistant", "", true);
    setBusy(true);
    let full = "";

    streamChat(history, {
      onToken: (t) => {
        full += t;
        appendToMessage(assistantId, t);
      },
      onError: (msg) => {
        appendToMessage(assistantId, `\n[error: ${msg}]`);
        finishMessage(assistantId);
        setBusy(false);
      },
      onDone: async () => {
        finishMessage(assistantId);
        setBusy(false);
        if (speak && full.trim()) {
          const wav = await fetchTts(full);
          if (wav) {
            playerRef.current ??= new AudioPlayer(setSpeaking);
            await playerRef.current.resume();
            void playerRef.current.enqueue(wav);
          }
        }
      },
    });
  };

  // ---------------- voice mode ----------------
  useEffect(() => {
    if (mode !== "voice") return;

    const client = new VoiceClient({
      onTranscript: (text) => {
        addMessage("user", text);
        assistantIdRef.current = null;
        setThinking(true);
      },
      onToken: (text) => {
        setThinking(false);
        if (!assistantIdRef.current) {
          assistantIdRef.current = addMessage("assistant", text, true);
        } else {
          appendToMessage(assistantIdRef.current, text);
        }
      },
      onTurnDone: () => {
        setThinking(false);
        if (assistantIdRef.current) finishMessage(assistantIdRef.current);
        assistantIdRef.current = null;
      },
      onError: (message) => {
        setThinking(false);
        addMessage("assistant", `[error: ${message}]`);
      },
      onListeningChange: setListening,
      onSpeakingChange: setSpeaking,
    });

    voiceRef.current = client;
    setStatus("starting microphone…");
    client
      .start()
      .then(() => setStatus("voice mode — listening"))
      .catch((e) => setStatus(`mic error: ${e.message}`));

    return () => {
      client.stop();
      voiceRef.current = null;
      setListening(false);
      setSpeaking(false);
      setThinking(false);
    };
  }, [mode]);

  const changeMode = (m: Mode) => {
    if (m === mode) return;
    setMode(m);
    setStatus(m === "text" ? "text mode" : "voice mode");
  };

  return (
    <div className="mx-auto flex h-full max-w-3xl flex-col bg-slate-900 text-slate-100">
      <Header
        mode={mode}
        onModeChange={changeMode}
        speak={speak}
        onSpeakChange={setSpeak}
        status={status}
      />

      <MessageList messages={messages} />

      {mode === "voice" ? (
        <div className="border-t border-slate-800 py-6">
          <VoiceOrb listening={listening} speaking={speaking} thinking={thinking} />
        </div>
      ) : (
        <Composer disabled={busy} onSend={sendText} />
      )}
    </div>
  );
}
