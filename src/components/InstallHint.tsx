"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";

/**
 * 홈 화면에 추가 안내.
 * - 카톡·네이버·인스타 등 앱 안 브라우저: 홈 화면 추가가 안 되니 Safari(안드로이드는 크롬)로 열라고 안내.
 *   카톡이면 바깥 브라우저로 바로 여는 버튼도 줍니다.
 * - 아이폰 Safari: 공유 → 홈 화면에 추가 방법 안내.
 * - 이미 홈 화면 앱으로 열었거나, 닫기를 눌렀으면 안 보여요(닫기는 14일 동안 기억).
 */
type Kind = "kakao" | "inapp-ios" | "inapp-android" | "ios-safari" | "ios-other";

const DISMISS_KEY = "songbaek:installHintDismissedAt";
const DISMISS_DAYS = 14;

function detect(): Kind | null {
  const ua = navigator.userAgent;
  const standalone =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return null;

  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  if (!ios && !android) return null;

  if (/KAKAOTALK/i.test(ua)) return "kakao";
  const inApp = /NAVER|Instagram|FBAN|FBAV|Line\/|DaumApps|everytimeApp|Whale\/.*inapp|; wv\)/i.test(ua);
  if (inApp) return ios ? "inapp-ios" : "inapp-android";
  if (ios) return /CriOS|FxiOS|EdgiOS|Whale/i.test(ua) ? "ios-other" : "ios-safari";
  return null; // 안드로이드 크롬 등은 브라우저 메뉴에 '홈 화면에 추가'가 잘 보여서 생략
}

export function InstallHint() {
  const [kind, setKind] = useState<Kind | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const at = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
        if (at && Date.now() - at < DISMISS_DAYS * 86_400_000) return;
      } catch {}
      setKind(detect());
    }, 300);
    return () => clearTimeout(t);
  }, []);

  if (!kind) return null;

  const close = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {}
    setKind(null);
  };

  const openOutside = () => {
    window.location.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(window.location.href)}`;
  };

  const browser = kind === "inapp-android" ? "크롬" : "Safari";

  return (
    <div className="relative rounded-2xl border-2 border-sky-200 bg-sky-50 p-3 pr-10 text-sm text-sky-900 shadow-sm">
      <button
        type="button"
        onClick={close}
        aria-label="안내 닫기"
        className="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-full text-sky-400 hover:bg-sky-100"
      >
        <X size={16} />
      </button>
      <p className="font-bold">📱 송백실을 홈 화면에 추가해요!</p>
      {kind === "ios-safari" ? (
        <p className="mt-1 leading-relaxed">
          아래 <b>공유 버튼(□↑)</b>을 누르고, 메뉴를 <b>아래로 내려 &lsquo;홈 화면에 추가&rsquo;</b>를 눌러요.
          <span className="block text-xs text-sky-700">공유 버튼이 안 보이면 주소창 옆 ⋯ → 공유</span>
        </p>
      ) : kind === "ios-other" ? (
        <p className="mt-1 leading-relaxed">
          아이폰은 <b>Safari</b>에서 추가하는 게 제일 쉬워요. Safari에서 <b>songbaek-app.vercel.app</b>을 열고
          공유(□↑) → &lsquo;홈 화면에 추가&rsquo;를 눌러요.
        </p>
      ) : (
        <>
          <p className="mt-1 leading-relaxed">
            {kind === "kakao" ? "카톡" : "이 앱"} 안에서는 홈 화면에 추가가 안 돼요. <b>{browser}로 열어서</b> 추가해 주세요.
            {kind !== "kakao" && (
              <span className="block text-xs text-sky-700">오른쪽 위·아래의 ⋯ 메뉴 → &lsquo;다른 브라우저로 열기&rsquo;</span>
            )}
          </p>
          {kind === "kakao" && (
            <button
              type="button"
              onClick={openOutside}
              className="mt-2 min-h-10 rounded-full bg-sky-500 px-4 py-2 text-sm font-bold text-white active:scale-[0.98]"
            >
              {/iPhone|iPad|iPod/i.test(navigator.userAgent) ? "Safari" : "기본 브라우저"}로 열기
            </button>
          )}
        </>
      )}
    </div>
  );
}
