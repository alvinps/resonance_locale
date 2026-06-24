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
  const [paused, setPaused] = useState(false);
  const [status, setStatus] = useState("connecting…");
  const [online, setOnline] = useState(false);
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState("");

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

  // ---------------- startup: models + health ----------------
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/models");
        const data = await res.json();
        setModels(data.models ?? []);
        setModel((prev) => prev || data.default || data.models?.[0] || "");
        const ok = !data.error;
        setOnline(ok);
        setStatus(ok ? "text mode" : "LLM unreachable — is Ollama running?");
      } catch {
        setOnline(false);
        setStatus("backend unreachable");
      }
    })();
  }, []);

  const changeModel = (m: string) => {
    setModel(m);
    voiceRef.current?.setModel(m);
  };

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

    streamChat(history, model, {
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
    }, model);

    voiceRef.current = client;
    setPaused(false);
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
      setPaused(false);
    };
  }, [mode]);

  const toggleListening = () => {
    const client = voiceRef.current;
    if (!client) return;
    if (paused) {
      client.resumeListening();
      setPaused(false);
      setStatus("voice mode — listening");
    } else {
      client.pauseListening();
      setPaused(true);
      setListening(false);
      setSpeaking(false);
      setThinking(false);
      if (assistantIdRef.current) {
        finishMessage(assistantIdRef.current);
        assistantIdRef.current = null;
      }
      setStatus("paused");
    }
  };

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
        models={models}
        model={model}
        onModelChange={changeModel}
        status={status}
        online={online}
      />

      <MessageList messages={messages} />

      {mode === "voice" ? (
        <div className="border-t border-slate-800 py-6">
          <VoiceOrb
            listening={listening}
            speaking={speaking}
            thinking={thinking}
            paused={paused}
            onClick={toggleListening}
          />
        </div>
      ) : (
        <Composer disabled={busy} onSend={sendText} />
      )}
    </div>
  );
}
