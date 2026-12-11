import React from 'react';
import type {
  CareType,
  CostBreakdown,
  HospitalTier,
  InsuranceGenerationId,
  MedicalBriefing,
} from '../types/briefing';
import { CostBreakdownBar } from './CostBreakdownBar';
import { IndemnityCalculator } from './IndemnityCalculator';
import { InsuranceChecklist } from './InsuranceChecklist';

interface BriefingViewProps {
  briefing: MedicalBriefing;
  analyzedFileCount: number;
  isAnalyzing: boolean;
  editedCosts: CostBreakdown;
  editedCareType: CareType;
  editedHospitalTier: HospitalTier;
  editedCareDays: number;
  editedSevere5th: boolean;
  selectedGeneration: InsuranceGenerationId | null;
  copied: boolean;
  onSelectGeneration: (gen: InsuranceGenerationId | null) => void;
  onUpdateOverrides: (patch: {
    costs?: CostBreakdown;
    careType?: CareType;
    hospitalTier?: HospitalTier;
    careDays?: number;
    isSevereFor5thGen?: boolean;
  }) => void;
  onResetOverrides: () => void;
  onCopySummary: () => void;
}

const TIER_LABELS: Record<HospitalTier, string> = {
  clinic: '의원',
  hospital: '병원',
  general: '종합병원',
  tertiary: '상급종합병원',
};

export const BriefingView: React.FC<BriefingViewProps> = ({
  briefing,
  analyzedFileCount,
  isAnalyzing,
  editedCosts,
  editedCareType,
  editedHospitalTier,
  editedCareDays,
  editedSevere5th,
  selectedGeneration,
  copied,
  onSelectGeneration,
  onUpdateOverrides,
  onResetOverrides,
  onCopySummary,
}) => {
  if (isAnalyzing) {
    return (
      <article
        aria-busy="true"
        aria-label="진료 서류 분석 중"
        className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 sm:p-8 space-y-6"
      >
        <div className="space-y-3 animate-pulse">
          <div className="h-4 w-36 rounded bg-slate-200" />
          <div className="h-7 w-11/12 rounded bg-slate-200" />
          <div className="h-7 w-3/4 rounded bg-slate-200" />
          <div className="h-4 w-64 rounded bg-slate-100 mt-2" />
        </div>

        <div className="pt-6 border-t border-slate-100 space-y-3 animate-pulse">
          <div className="h-4 w-24 rounded bg-slate-200" />
          <div className="h-5 w-60 rounded bg-slate-200" />
          <div className="h-4 w-full rounded bg-slate-100" />
        </div>

        <div className="pt-6 border-t border-slate-100 space-y-3 animate-pulse">
          <div className="h-4 w-28 rounded bg-slate-200" />
          <div className="h-3 w-full rounded-full bg-slate-100" />
          <div className="h-3 w-11/12 rounded-full bg-slate-100" />
          <div className="h-3 w-2/3 rounded-full bg-slate-100" />
        </div>

        <div className="pt-6 border-t border-slate-100 animate-pulse">
          <div className="h-48 rounded-2xl bg-slate-100" />
        </div>
      </article>
    );
  }

  const periodText =
    briefing.periodStart && briefing.periodEnd && briefing.periodStart !== briefing.periodEnd
      ? `${briefing.periodStart}~${briefing.periodEnd}`
      : briefing.periodStart || '진료일 확인 필요';

  const tierDisplay = TIER_LABELS[editedHospitalTier] || briefing.hospitalTierLabel;

  return (
    <article
      id="summary-section"
      className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 sm:p-8"
    >
      {/* Quiet metadata eyebrow — no decorative pill */}
      <div className="text-xs font-medium text-slate-500">
        {briefing.isSample
          ? '예시 브리핑 · 가상의 환자'
          : `서류 분석 브리핑 · ${analyzedFileCount}장 판독 완료`}
      </div>

      {/* Summary Headline */}
      <h2 className="mt-2.5 text-xl sm:text-[26px] font-bold text-slate-900 leading-snug tracking-tight [text-wrap:balance]">
        {briefing.summaryHeadline}
      </h2>

      {/* Unboxed typographic metadata row */}
      <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-slate-600 tabular-nums">
        <span className="font-semibold text-slate-800">
          {editedCareType === 'inpatient' ? `입원 ${editedCareDays}일` : `통원 ${editedCareDays}일`}
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>기간 {periodText}</span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>{tierDisplay}</span>
        {briefing.department && (
          <>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>{briefing.department}</span>
          </>
        )}
      </div>

      {/* 어떤 병인가요 */}
      <section className="mt-6 pt-6 border-t border-slate-200/80">
        <h3 className="text-sm font-semibold text-slate-600 mb-3">어떤 병인가요</h3>
        {briefing.diagnoses.length > 0 ? (
          <div className="space-y-4">
            {briefing.diagnoses.map((diag, idx) => (
              <div key={`${diag.name}-${idx}`}>
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-base sm:text-[17px] font-bold text-slate-900">
                    {diag.name}
                  </span>
                  {diag.code && (
                    <span className="font-mono text-xs sm:text-sm text-slate-500 tabular-nums">
                      {diag.code}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-slate-600 leading-relaxed">{diag.explanation}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">
            올린 서류에서 상병명이 명확히 확인되지 않았습니다. 진단서나 처방전을 함께 올리면 더
            정확히 안내해 드립니다.
          </p>
        )}
      </section>

      {/* 어떤 수술·시술을 받았나요 */}
      <section className="mt-6 pt-6 border-t border-slate-200/80">
        <h3 className="text-sm font-semibold text-slate-600 mb-3">어떤 수술·시술을 받았나요</h3>
        {briefing.procedures.length > 0 ? (
          <div className="space-y-4">
            {briefing.procedures.map((proc, idx) => (
              <div key={`${proc.name}-${idx}`}>
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-base sm:text-[17px] font-bold text-slate-900">
                    {proc.name}
                  </span>
                  {proc.code && (
                    <span className="font-mono text-xs sm:text-sm text-slate-500 tabular-nums">
                      {proc.code}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-slate-600 leading-relaxed">{proc.explanation}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">
            서류상 확인된 수술 또는 침습적 시술 내역이 없습니다.
          </p>
        )}
      </section>

      {/* 눈에 띄는 치료·검사 */}
      {briefing.notableItems.length > 0 && (
        <section className="mt-6 pt-6 border-t border-slate-200/80">
          <h3 className="text-sm font-semibold text-slate-600 mb-3.5">눈에 띄는 치료·검사</h3>
          <div className="space-y-3.5">
            {briefing.notableItems.map((item, idx) => (
              <div key={`${item.title}-${idx}`}>
                <div className="text-[15px] font-bold text-slate-900">{item.title}</div>
                <p className="mt-0.5 text-sm text-slate-600 leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 병원비 */}
      <div className="mt-6">
        <CostBreakdownBar costs={editedCosts} />
      </div>

      {/* 의사 소견 */}
      {briefing.doctorOpinion && (
        <section className="py-6 border-t border-slate-200/80">
          <h3 className="text-sm font-semibold text-slate-600 mb-3">의사 소견</h3>
          <div className="rounded-xl bg-[#F3F5F9] px-4 py-3.5 text-sm text-slate-800 leading-relaxed">
            {briefing.doctorOpinion}
          </div>
        </section>
      )}

      {/* 실손 예상 보험금 */}
      <IndemnityCalculator
        briefing={briefing}
        editedCosts={editedCosts}
        editedCareType={editedCareType}
        editedHospitalTier={editedHospitalTier}
        editedCareDays={editedCareDays}
        editedSevere5th={editedSevere5th}
        selectedGeneration={selectedGeneration}
        onSelectGeneration={onSelectGeneration}
        onUpdateOverrides={onUpdateOverrides}
        onResetOverrides={onResetOverrides}
      />

      {/* 설계사가 확인해 볼 보험 */}
      <InsuranceChecklist
        items={briefing.insuranceChecklist}
        copied={copied}
        onCopySummary={onCopySummary}
      />
    </article>
  );
};
