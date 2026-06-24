import { useCallback, useEffect, useRef, useState } from "react";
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
  const [voices, setVoices] = useState<string[]>([]);
  const [voice, setVoice] = useState("");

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

  // ---------------- models + health (refreshable) ----------------
  // LM Studio loads/unloads models at runtime, so allow re-pulling the list
  // without a page reload. Keeps the current selection if it's still present.
  const loadModels = useCallback(async () => {
    try {
      const res = await fetch("/api/models");
      const data = await res.json();
      const list: string[] = data.models ?? [];
      setModels(list);
      setModel((prev) => (prev && list.includes(prev) ? prev : data.default || list[0] || ""));
      const ok = !data.error;
      setOnline(ok);
      setStatus(ok ? `${data.provider ?? "llm"} connected` : "LLM unreachable — is your model server running?");
    } catch {
      setOnline(false);
      setStatus("backend unreachable");
    }
  }, []);

  useEffect(() => {
    loadModels();
    (async () => {
      try {
        const res = await fetch("/api/voices");
        const data = await res.json();
        setVoices(data.voices ?? []);
        setVoice((prev) => prev || data.default || data.voices?.[0] || "");
      } catch {
        /* voices optional (non-Kokoro engine) */
      }
    })();
  }, [loadModels]);

  const changeModel = (m: string) => {
    setModel(m);
    voiceRef.current?.setModel(m);
  };

  const changeVoice = (v: string) => {
    setVoice(v);
    voiceRef.current?.setVoice(v);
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
          const wav = await fetchTts(full, voice);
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
    }, model, voice);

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
  };

  return (
    <div className="flex h-full items-center justify-center p-0 sm:p-6">
      <div className="flex h-full w-full max-w-3xl flex-col overflow-hidden border border-white/10 bg-slate-950/40 shadow-2xl shadow-black/40 backdrop-blur-xl sm:h-[min(92vh,900px)] sm:rounded-3xl">
        <Header
          mode={mode}
          onModeChange={changeMode}
          speak={speak}
          onSpeakChange={setSpeak}
          models={models}
          model={model}
          onModelChange={changeModel}
          onRefreshModels={loadModels}
          voices={voices}
          voice={voice}
          onVoiceChange={changeVoice}
          status={status}
          online={online}
        />

        <MessageList messages={messages} />

        {mode === "voice" ? (
          <div className="border-t border-white/10 bg-white/[0.02] py-8">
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
    </div>
  );
}
