import React from 'react';
import { Check, Copy } from 'lucide-react';
import type { InsuranceCheckItem } from '../types/briefing';

interface InsuranceChecklistProps {
  items: InsuranceCheckItem[];
  copied: boolean;
  onCopySummary: () => void;
}

export const InsuranceChecklist: React.FC<InsuranceChecklistProps> = ({
  items,
  copied,
  onCopySummary,
}) => {
  return (
    <section
      id="checklist-section"
      aria-labelledby="checklist-title"
      className="pt-6 border-t border-slate-200/80"
    >
      <h3 id="checklist-title" className="text-sm font-semibold text-slate-600 mb-3.5">
        설계사가 확인해 볼 보험
      </h3>

      {items.length > 0 ? (
        <div className="space-y-2.5">
          {items.map((item, idx) => (
            <div
              key={`${item.title}-${idx}`}
              className="rounded-xl bg-[#FDF2E9] border border-[#F8DEC7] px-4 py-3.5"
            >
              <div className="text-sm font-bold text-[#9A3412]">{item.title}</div>
              <p className="mt-1 text-xs sm:text-sm text-slate-700 leading-relaxed">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-slate-500">
          확인된 특이 담보 항목이 없습니다. 기본 실손보험 청구 여부를 확인해 보세요.
        </p>
      )}

      <div className="mt-5">
        <button
          type="button"
          onClick={onCopySummary}
          className="inline-flex items-center justify-center gap-2 min-h-[42px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-800 hover:bg-slate-50 hover:border-slate-400 active:scale-[0.99] transition-all cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 text-[#15803D]" />
              <span>요약 복사됨</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4 text-slate-600" />
              <span>요약 복사</span>
            </>
          )}
        </button>
      </div>

      <p className="mt-4 text-xs text-slate-500 leading-relaxed">
        서류를 읽어 만든 참고용 요약입니다. 숫자와 코드는 원본 서류로 확인하고, 보험금 지급 여부는
        약관과 보험사 심사에 따릅니다.
      </p>
    </section>
  );
};
