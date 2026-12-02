/**
 * 송백실 마스코트 '송이'(아기 소나무). 연속 기록에 따라 표정이 바뀌어요.
 * happy: 오늘 인증 완료 / worried: 오늘 아직(기록 끊길 위기) / melting: 오래 안 옴 / sleepy: 아직 한 번도 안 함
 */
export type SongiMood = "happy" | "worried" | "melting" | "sleepy";

const DARK = "#1f2937";

export function Songi({ mood, size = 72, className = "" }: { mood: SongiMood; size?: number; className?: string }) {
  const melting = mood === "melting";
  const g1 = melting ? "#86efac" : "#4ade80";
  const g2 = melting ? "#4ade80" : "#22c55e";
  const g3 = melting ? "#22c55e" : "#16a34a";
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={`${mood === "happy" ? "animate-bounce [animation-duration:2s]" : ""} ${className}`}
      role="img"
      aria-label={`송이 ${{ happy: "신남", worried: "걱정", melting: "녹는 중", sleepy: "졸림" }[mood]}`}
    >
      {/* 녹아내린 웅덩이 */}
      {melting && <ellipse cx="60" cy="111" rx="46" ry="6" fill={g3} opacity="0.85" />}
      {/* 줄기 */}
      <rect x="52" y={melting ? 94 : 92} width="16" height={melting ? 14 : 16} rx="3" fill="#a16207" />
      {/* 나무: 아래 → 위 */}
      <g transform={melting ? "translate(0 6) scale(1 0.94)" : undefined} strokeLinejoin="round">
        <polygon points="60,48 100,92 20,92" fill={g3} stroke={g3} strokeWidth="10" />
        <polygon points="60,30 88,64 32,64" fill={g2} stroke={g2} strokeWidth="10" />
        <polygon points="60,14 78,42 42,42" fill={g1} stroke={g1} strokeWidth="10" transform={melting ? "rotate(-12 60 40)" : undefined} />
      </g>
      {/* 녹아 흐르는 방울 */}
      {melting && (
        <g fill={g3}>
          <path d="M18 94 h14 v8 q0 8 -7 8 q-7 0 -7 -8z" />
          <path d="M36 96 h8 v4 q0 5 -4 5 q-4 0 -4 -5z" />
          <path d="M76 96 h10 v9 q0 6 -5 6 q-5 0 -5 -6z" />
          <path d="M92 94 h10 v3 q0 5 -5 5 q-5 0 -5 -5z" />
        </g>
      )}
      {/* 별 */}
      {mood === "happy" && <path d="M60 2 l3 6 6.5 1 -4.7 4.5 1.2 6.5 -6 -3.2 -6 3.2 1.2 -6.5 -4.7 -4.5 6.5 -1z" fill="#facc15" />}

      {/* 얼굴 */}
      <g transform={melting ? "translate(0 7)" : undefined}>
        <ellipse cx="41" cy="83" rx="6" ry="3.5" fill="#f9a8d4" opacity={mood === "sleepy" ? 0.6 : 0.95} />
        <ellipse cx="79" cy="83" rx="6" ry="3.5" fill="#f9a8d4" opacity={mood === "sleepy" ? 0.6 : 0.95} />
        {mood === "happy" && (
          <>
            <path d="M43 77 q5 -7 10 0" stroke={DARK} strokeWidth="3.5" fill="none" strokeLinecap="round" />
            <path d="M67 77 q5 -7 10 0" stroke={DARK} strokeWidth="3.5" fill="none" strokeLinecap="round" />
            <path d="M52 82 q8 9 16 0 z" fill={DARK} />
            <path d="M56 85.5 q4 3 8 0" fill="#fb7185" />
          </>
        )}
        {mood === "worried" && (
          <>
            <path d="M42 71 l9 -3" stroke={DARK} strokeWidth="2.5" strokeLinecap="round" />
            <path d="M78 71 l-9 -3" stroke={DARK} strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="48" cy="77" r="4.5" fill={DARK} />
            <circle cx="72" cy="77" r="4.5" fill={DARK} />
            <circle cx="49.5" cy="75.5" r="1.4" fill="#fff" />
            <circle cx="73.5" cy="75.5" r="1.4" fill="#fff" />
            <path d="M52 87 q4 -4 8 0 q4 4 8 0" stroke={DARK} strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <path d="M92 58 q5 7 0 9 q-5 -2 0 -9z" fill="#7dd3fc" />
          </>
        )}
        {mood === "melting" && (
          <>
            <path d="M42 75 q6 5 12 1" stroke={DARK} strokeWidth="3" fill="none" strokeLinecap="round" />
            <path d="M66 76 q6 4 12 -1" stroke={DARK} strokeWidth="3" fill="none" strokeLinecap="round" />
            <ellipse cx="60" cy="87" rx="5" ry="3.5" fill={DARK} />
            <path d="M47 79 q2.5 4 0 6 q-2.5 -2 0 -6z" fill="#7dd3fc" />
            <path d="M73 80 q2.5 4 0 6 q-2.5 -2 0 -6z" fill="#7dd3fc" />
          </>
        )}
        {mood === "sleepy" && (
          <>
            <path d="M43 77 q5 4 10 0" stroke={DARK} strokeWidth="3" fill="none" strokeLinecap="round" />
            <path d="M67 77 q5 4 10 0" stroke={DARK} strokeWidth="3" fill="none" strokeLinecap="round" />
            <circle cx="60" cy="86" r="2.5" fill={DARK} />
            <text x="88" y="36" fontSize="14" fontWeight="900" fill="#a78bfa">z</text>
            <text x="98" y="24" fontSize="10" fontWeight="900" fill="#c4b5fd">z</text>
          </>
        )}
      </g>
    </svg>
  );
}

export function songiMood(doneToday: boolean, streak: number, daysAway: number | null): SongiMood {
  if (doneToday) return "happy";
  if (daysAway === null) return "sleepy";
  if (streak > 0 || daysAway <= 3) return "worried";
  return "melting";
}
