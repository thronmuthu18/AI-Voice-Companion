interface AiPresenceProps {
  state?: "idle" | "thinking" | "streaming" | "listening" | "error";
  size?: number;
}

/**
 * Lightweight GPU-composited cosmic glass orb.
 * Preserves the exact { state, size } API for VoiceModeOverlay and chat indicators
 * without allocating extra WebGL contexts.
 */
export default function AiPresence({ state = "idle", size = 48 }: AiPresenceProps) {
  const isError = state === "error";
  const isActive = state === "thinking" || state === "streaming" || state === "listening";

  const gradient = isError
    ? "radial-gradient(circle at 32% 30%, rgba(252,165,165,0.95), rgba(239,68,68,0.75) 55%, rgba(127,29,29,0.85))"
    : state === "listening"
    ? "radial-gradient(circle at 32% 30%, rgba(167,243,208,0.92), rgba(56,189,248,0.78) 52%, rgba(79,70,229,0.85))"
    : state === "thinking" || state === "streaming"
    ? "radial-gradient(circle at 32% 30%, rgba(196,181,253,0.95), rgba(99,102,241,0.82) 52%, rgba(30,58,138,0.9))"
    : "radial-gradient(circle at 32% 30%, rgba(147,197,253,0.92), rgba(59,130,246,0.75) 54%, rgba(49,46,129,0.88))";

  const glowColor = isError
    ? "rgba(239, 68, 68, 0.45)"
    : state === "listening"
    ? "rgba(56, 189, 248, 0.45)"
    : "rgba(99, 102, 241, 0.45)";

  return (
    <div
      style={{ width: size, height: size }}
      className="relative flex items-center justify-center shrink-0 select-none"
      aria-hidden="true"
    >
      {/* Outer ambient halo */}
      <span
        className={`absolute inset-0 rounded-full blur-md transition-opacity duration-300 ${
          isActive ? "animate-cosmic-pulse opacity-90" : "opacity-55"
        }`}
        style={{ background: glowColor }}
      />

      {/* Core glass orb */}
      <span
        className={`relative block rounded-full border border-white/30 shadow-inner ${
          isActive ? "animate-cosmic-breathe" : ""
        }`}
        style={{
          width: Math.max(12, Math.round(size * 0.78)),
          height: Math.max(12, Math.round(size * 0.78)),
          background: gradient,
          boxShadow: `inset 0 2px 6px rgba(255,255,255,0.45), 0 0 18px ${glowColor}`,
        }}
      />
    </div>
  );
}
