/** Visual + clickable state for voice mode. Click to pause/resume listening. */
export function VoiceOrb({
  listening,
  speaking,
  thinking,
  paused,
  onClick,
}: {
  listening: boolean;
  speaking: boolean;
  thinking: boolean;
  paused: boolean;
  onClick: () => void;
}) {
  const { label, ring, icon } = paused
    ? { label: "Paused — click to resume", ring: "ring-slate-600", icon: "▶️" }
    : listening
      ? { label: "Listening… (click to stop)", ring: "ring-emerald-500 animate-pulse", icon: "🎙️" }
      : thinking
        ? { label: "Thinking… (click to stop)", ring: "ring-amber-500 animate-pulse", icon: "🎙️" }
        : speaking
          ? { label: "Speaking… (click to stop)", ring: "ring-indigo-500 animate-pulse", icon: "🎙️" }
          : { label: "Ready — just start talking (click to pause)", ring: "ring-slate-700", icon: "🎙️" };

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6">
      <button
        type="button"
        onClick={onClick}
        title={paused ? "Resume listening" : "Stop / pause listening"}
        aria-label={paused ? "Resume listening" : "Stop listening"}
        className={`flex h-32 w-32 items-center justify-center rounded-full bg-slate-800 text-4xl ring-4 transition hover:scale-105 hover:bg-slate-700 focus:outline-none focus:ring-offset-2 focus:ring-offset-slate-900 ${ring}`}
      >
        {icon}
      </button>
      <p className="text-sm text-slate-400">{label}</p>
    </div>
  );
}
