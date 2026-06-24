/** Animated, clickable voice orb. Click to pause/resume listening. */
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
  const state = paused
    ? {
        label: "Paused",
        hint: "click to resume",
        glow: "shadow-slate-700/40",
        from: "from-slate-600",
        to: "to-slate-700",
        ring: "ring-slate-600/40",
        icon: "▶",
        halo: false,
      }
    : listening
      ? {
          label: "Listening",
          hint: "click to stop",
          glow: "shadow-emerald-500/40",
          from: "from-emerald-400",
          to: "to-teal-500",
          ring: "ring-emerald-400/40",
          icon: "🎙️",
          halo: true,
        }
      : thinking
        ? {
            label: "Thinking",
            hint: "click to stop",
            glow: "shadow-amber-500/40",
            from: "from-amber-400",
            to: "to-orange-500",
            ring: "ring-amber-400/40",
            icon: "✦",
            halo: true,
          }
        : speaking
          ? {
              label: "Speaking",
              hint: "click to stop",
              glow: "shadow-indigo-500/50",
              from: "from-indigo-400",
              to: "to-fuchsia-500",
              ring: "ring-indigo-400/40",
              icon: "🔊",
              halo: true,
            }
          : {
              label: "Ready",
              hint: "just start talking",
              glow: "shadow-indigo-500/30",
              from: "from-indigo-500",
              to: "to-fuchsia-500",
              ring: "ring-white/10",
              icon: "🎙️",
              halo: false,
            };

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5">
      <button
        type="button"
        onClick={onClick}
        title={paused ? "Resume listening" : "Stop / pause listening"}
        aria-label={paused ? "Resume listening" : "Stop listening"}
        className="group relative flex h-36 w-36 items-center justify-center focus:outline-none"
      >
        {/* pulsing halos when active */}
        {state.halo && (
          <>
            <span
              className={`absolute inset-0 animate-halo rounded-full bg-gradient-to-br ${state.from} ${state.to}`}
            />
            <span
              className={`absolute inset-0 animate-halo rounded-full bg-gradient-to-br ${state.from} ${state.to}`}
              style={{ animationDelay: "1.2s" }}
            />
          </>
        )}
        {/* the orb */}
        <span
          className={`relative flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br ${state.from} ${state.to} text-3xl shadow-2xl ${state.glow} ring-4 ${state.ring} transition duration-300 group-hover:scale-105 group-active:scale-95 ${
            paused ? "" : "animate-breathe"
          }`}
        >
          <span className="drop-shadow">{state.icon}</span>
        </span>
      </button>

      <div className="text-center">
        <p className="text-sm font-medium text-slate-200">{state.label}</p>
        <p className="text-xs text-slate-500">{state.hint}</p>
      </div>
    </div>
  );
}
