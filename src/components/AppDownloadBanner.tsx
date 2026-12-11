import React, { useState } from 'react';

const GOOGLE_PLAY_URL =
  'https://play.google.com/store/apps/details?id=com.appg.bankdiary.expert';
const APPLE_STORE_URL =
  'https://apps.apple.com/kr/app/%EB%B1%85%ED%81%AC%EB%8B%A4%EC%9D%B4%EC%96%B4%EB%A6%AC-%EB%B3%B4%ED%97%98-%EC%A0%84%EB%AC%B8%EA%B0%80%EC%9A%A9/id1543640453';
const LOGO_SRC = '/assets/aistudio/___18_4x-100_02d3bfcf.jpg';

export const AppDownloadBanner: React.FC = () => {
  const [imgError, setImgError] = useState(false);

  return (
    <section
      aria-label="뱅크다이어리 전문가앱 다운로드"
      className="mb-6 sm:mb-7 rounded-2xl border border-slate-200/80 bg-white p-4 sm:px-5 sm:py-4 shadow-xs"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 min-w-0">
          {!imgError ? (
            <img
              src={LOGO_SRC}
              alt="뱅크다이어리"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-6 sm:h-7 w-auto object-contain mix-blend-multiply shrink-0"
            />
          ) : (
            <span className="text-base font-bold text-[#0F6CBD] tracking-tight shrink-0">
              뱅크다이어리
            </span>
          )}
          <span className="text-[15px] sm:text-base font-semibold text-slate-900 whitespace-nowrap">
            전문가앱
          </span>
        </div>

        <span className="text-xs sm:text-[13px] font-medium text-[#0E7490] whitespace-nowrap shrink-0">
          앱 다운로드
        </span>
      </div>

      <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <a
          href={GOOGLE_PLAY_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 hover:border-slate-300 transition-colors whitespace-nowrap"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="w-4 h-4 shrink-0"
            fill="none"
          >
            <path d="M3.6 2.3C3.2 2.7 3 3.3 3 4.1V19.9C3 20.7 3.2 21.3 3.6 21.7L3.8 21.8L12.7 12.9V12.7V12.5L3.8 3.6L3.6 2.3Z" fill="#00D2FF" />
            <path d="M15.6 15.8L12.7 12.9V12.7V12.5L15.6 9.6L15.8 9.7L19.3 11.7C20.3 12.3 20.3 13.2 19.3 13.7L15.8 15.7L15.6 15.8Z" fill="#FFCE00" />
            <path d="M15.8 15.7L12.7 12.6L3.6 21.7C3.9 22 4.5 22.1 5.2 21.7L15.8 15.7Z" fill="#F03D4C" />
            <path d="M15.8 9.7L5.2 3.7C4.5 3.3 3.9 3.4 3.6 3.7L12.7 12.8L15.8 9.7Z" fill="#00F076" />
          </svg>
          <span>구글플레이</span>
        </a>

        <a
          href={APPLE_STORE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 hover:border-slate-300 transition-colors whitespace-nowrap"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="w-4 h-4 shrink-0"
            fill="none"
          >
            <rect x="2" y="2" width="20" height="20" rx="5" fill="#0D84FF" />
            <path
              d="M12 6.5L7.6 14.3H9.4L10.3 12.6H13.7L14.6 14.3H16.4L12 6.5ZM11 11.1L12 9.1L13 11.1H11Z"
              fill="white"
            />
            <path d="M7.2 15.5H16.8" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <span>애플스토어</span>
        </a>
      </div>
    </section>
  );
};
