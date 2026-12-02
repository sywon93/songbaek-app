/**
 * 연속 기록 칩에 들어갈 '살짝 킹받는' 응원 멘트.
 * 같은 날에는 같은 멘트(새로고침해도 안 바뀜), 날마다 바뀌어요.
 */

function pick<T>(list: T[], seed: string): T {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return list[h % list.length];
}

/** "강민우" → "민우", 두 글자 이름은 그대로. */
function givenName(name: string): string {
  const n = name.trim();
  return n.length === 3 ? n.slice(1) : n;
}

/** 이 연속 일수가 되는 날 받는 도전 도장 */
function milestone(day: number): string | null {
  if (day >= 5 && day % 5 === 0) return "🏅 개근왕";
  if (day === 3) return "🐢 꾸준해요";
  return null;
}

export function streakMessage({
  name,
  streak,
  doneToday,
  daysAway,
  seed,
}: {
  name: string;
  /** 지금까지 연속 일수(오늘 안 했으면 어제까지) */
  streak: number;
  doneToday: boolean;
  /** 마지막 인증 뒤로 며칠 지났는지. 한 번도 없으면 null */
  daysAway: number | null;
  /** 날짜 + 학생 id: 하루 동안 같은 멘트 */
  seed: string;
}): string {
  const me = givenName(name);
  // 주말은 쉬어도 안 끊기니까 금·토요일에는 '내일' 대신 '월요일'.
  const [y, m, d] = seed.slice(0, 10).split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const weekendNext = dow === 5 || dow === 6;
  const nextDay = weekendNext ? "월요일에" : "내일"; // "내일 오면" / "월요일에 오면"
  const nextDayToo = weekendNext ? "월요일에도" : "내일도";

  if (doneToday) {
    const next = milestone(streak + 1);
    if (next) return `🔥 ${streak}일 연속! ${nextDay} 오면 ${next} 도장이에요. 안 오면… 알죠? 👀`;
    if (streak === 1) return pick([`🔥 1일째! 시작이 반이에요. ${nextDayToo} 올 거죠? 👀`, `🔥 1일째! ${nextDay} 안 오면 이 불꽃 꺼져요. 진짜로요 🕯️`], seed);
    return pick(
      [
        `🔥 ${streak}일 연속! 오늘도 해냈다니… 솔직히 좀 멋있어요`,
        `🔥 ${streak}일 연속! ${nextDayToo} 여기서 기다릴게요 (진짜로)`,
        `🔥 ${streak}일 연속! 이 기세면 황금 도장도 겁먹겠어요 🏆`,
        `🔥 ${streak}일 연속! ${me}님 없으면 송백실이 허전해요`,
      ],
      seed,
    );
  }

  if (streak > 0) {
    const next = milestone(streak + 1);
    if (next) return `🔥 ${streak}일 연속! 오늘 하면 ${next} 도장인데… 설마 놓칠 거예요? 🥺`;
    return pick(
      [
        `🔥 ${streak}일 연속 기록이 오늘 사라질 위기예요… 😰`,
        `🔥 ${streak}일 쌓은 거 오늘 날릴 거예요? 진짜로요? 🥺`,
        `🔥 ${streak}일 연속! 오늘 안 하면 도장들이 서운해해요 💮`,
        `🔥 ${me}님, ${streak}일 연속 기록이 숨죽이고 기다리는 중…`,
      ],
      seed,
    );
  }

  if (daysAway === null) return "아직 연속 기록이 없어요 · 오늘 인증하면 1일째! 🔥";
  if (daysAway <= 3) return pick(["잠깐 쉬었죠? 괜찮아요. 오늘 다시 1일째부터! 🔥", "불꽃이 꺼졌어요… 오늘 다시 켜 볼까요? 🕯️"], seed);
  return pick(
    [
      `${me}님… 송백실이 ${daysAway}일째 기다리고 있어요 🥲`,
      `${daysAway}일 만이에요! 혹시 저 잊은 거 아니죠? 👀`,
      `도장들이 ${daysAway}일째 ${me}님만 기다리는 중… 💮💮💮`,
      `${me}님 자리, ${daysAway}일째 비어 있어요. 오늘은 와요? 🥺`,
    ],
    seed,
  );
}
