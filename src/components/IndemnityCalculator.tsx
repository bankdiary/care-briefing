import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, ChevronDown, ChevronUp, RotateCcw, SlidersHorizontal } from 'lucide-react';
import type {
  CareType,
  CostBreakdown,
  HospitalTier,
  InsuranceGenerationId,
  MedicalBriefing,
} from '../types/briefing';
import {
  calculateAllGenerations,
  calculateClaimDeadline,
  calculateGenerationPayout,
  formatManWon,
  formatWon,
  INSURANCE_GENERATIONS,
  resolveGenerationFromMonth,
} from '../utils/insuranceCalculator';

interface IndemnityCalculatorProps {
  briefing: MedicalBriefing;
  editedCosts: CostBreakdown;
  editedCareType: CareType;
  editedHospitalTier: HospitalTier;
  editedCareDays: number;
  editedSevere5th: boolean;
  selectedGeneration: InsuranceGenerationId | null;
  onSelectGeneration: (gen: InsuranceGenerationId | null) => void;
  onUpdateOverrides: (patch: {
    costs?: CostBreakdown;
    careType?: CareType;
    hospitalTier?: HospitalTier;
    careDays?: number;
    isSevereFor5thGen?: boolean;
  }) => void;
  onResetOverrides: () => void;
}

export const IndemnityCalculator: React.FC<IndemnityCalculatorProps> = ({
  briefing,
  editedCosts,
  editedCareType,
  editedHospitalTier,
  editedCareDays,
  editedSevere5th,
  selectedGeneration,
  onSelectGeneration,
  onUpdateOverrides,
  onResetOverrides,
}) => {
  const [joinMonth, setJoinMonth] = useState('');
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  const deadline = useMemo(
    () => calculateClaimDeadline(briefing.periodStart),
    [briefing.periodStart]
  );

  const allResults = useMemo(
    () =>
      calculateAllGenerations(
        editedCosts,
        editedCareType,
        editedHospitalTier,
        editedCareDays,
        editedSevere5th
      ),
    [editedCosts, editedCareType, editedHospitalTier, editedCareDays, editedSevere5th]
  );

  const selectedResult = useMemo(() => {
    if (!selectedGeneration) return null;
    return calculateGenerationPayout(
      selectedGeneration,
      editedCosts,
      editedCareType,
      editedHospitalTier,
      editedCareDays,
      editedSevere5th
    );
  }, [
    selectedGeneration,
    editedCosts,
    editedCareType,
    editedHospitalTier,
    editedCareDays,
    editedSevere5th,
  ]);

  const handleJoinMonthChange = (value: string) => {
    setJoinMonth(value);
    const matched = resolveGenerationFromMonth(value);
    if (matched) {
      onSelectGeneration(matched);
    }
  };

  const handleCostFieldChange = (field: keyof CostBreakdown, raw: string) => {
    const digits = raw.replace(/[^0-9]/g, '');
    const numeric = digits ? Number(digits) : 0;
    const nextCosts: CostBreakdown = {
      ...editedCosts,
      [field]: numeric,
    };

    if (field === 'coveredSelfPay' || field === 'uncoveredSelfPay') {
      nextCosts.patientTotalPaid = nextCosts.coveredSelfPay + nextCosts.uncoveredSelfPay;
      nextCosts.totalCost = nextCosts.insurancePaid + nextCosts.patientTotalPaid;
    } else if (field === 'insurancePaid') {
      nextCosts.totalCost = nextCosts.insurancePaid + nextCosts.patientTotalPaid;
    } else if (field === 'patientTotalPaid') {
      nextCosts.totalCost = nextCosts.insurancePaid + nextCosts.patientTotalPaid;
    }

    onUpdateOverrides({ costs: nextCosts });
  };

  const isModified =
    editedCareType !== briefing.careType ||
    editedHospitalTier !== briefing.hospitalTier ||
    editedCareDays !== briefing.careDays ||
    editedSevere5th !== briefing.isSevereFor5thGen ||
    editedCosts.totalCost !== briefing.costs.totalCost ||
    editedCosts.insurancePaid !== briefing.costs.insurancePaid ||
    editedCosts.coveredSelfPay !== briefing.costs.coveredSelfPay ||
    editedCosts.uncoveredSelfPay !== briefing.costs.uncoveredSelfPay ||
    (editedCosts.majorUncoveredCost ?? 0) !== (briefing.costs.majorUncoveredCost ?? 0);

  return (
    <section
      id="indemnity-section"
      aria-labelledby="indemnity-title"
      className="py-6 border-t border-slate-200/80"
    >
      <div className="rounded-2xl bg-[#EEF2FA] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="indemnity-title" className="text-base font-bold text-slate-900">
            실손 예상 보험금
          </h3>
          {isModified && (
            <span className="text-xs font-medium text-[#1E3A8A]">
              금액 수정 반영됨
            </span>
          )}
        </div>

        {/* 청구 가능 기간 안내 (Clean status text without decorative pill/dot) */}
        <div
          className={`mt-2.5 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium ${
            deadline.isExpired
              ? 'bg-amber-100 text-amber-900'
              : 'bg-[#DDF5E5] text-[#146C38]'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span className="tabular-nums">
            진료일 {deadline.visitDateFormatted} ·{' '}
            {deadline.isExpired
              ? `${deadline.deadlineFormatted} 청구 시효 경과 가능성`
              : `${deadline.deadlineFormatted}까지 청구 가능`}
          </span>
        </div>

        {/* 6개 세대 선택 버튼 */}
        <div
          className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2"
          role="group"
          aria-label="실손보험 세대 선택"
        >
          {INSURANCE_GENERATIONS.map((gen) => {
            const isSelected = selectedGeneration === gen.id;
            return (
              <button
                key={gen.id}
                type="button"
                onClick={() =>
                  onSelectGeneration(isSelected ? null : gen.id)
                }
                aria-pressed={isSelected}
                className={`min-h-[54px] rounded-xl px-3 py-2 text-center transition-all cursor-pointer border ${
                  isSelected
                    ? 'bg-[#1E3A8A] border-[#1E3A8A] text-white shadow-xs'
                    : 'bg-white border-slate-200/90 text-slate-900 hover:border-[#1E3A8A]/40 hover:bg-white'
                }`}
              >
                <div className="text-sm font-bold whitespace-nowrap">{gen.label}</div>
                <div
                  className={`text-[11px] tabular-nums whitespace-nowrap ${
                    isSelected ? 'text-blue-100' : 'text-slate-500'
                  }`}
                >
                  {gen.periodLabel}
                </div>
              </button>
            );
          })}
        </div>

        {/* 가입 시기로 찾기 */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
          <label
            htmlFor="join-month-input"
            className="text-xs font-medium text-slate-600 whitespace-nowrap"
          >
            가입 시기로 찾기
          </label>
          <div className="relative inline-flex items-center">
            <Calendar className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute left-3" />
            <input
              id="join-month-input"
              type="month"
              value={joinMonth}
              onChange={(e) => handleJoinMonthChange(e.target.value)}
              className="min-h-[40px] rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs sm:text-sm text-slate-800 tabular-nums focus:outline-2 focus:outline-[#1E3A8A]"
            />
          </div>
          {joinMonth && selectedGeneration && (
            <span className="text-xs text-[#1E3A8A] font-medium">
              → {INSURANCE_GENERATIONS.find((g) => g.id === selectedGeneration)?.label}에 해당합니다
            </span>
          )}
        </div>

        {/* 선택된 세대 상세 계산 패널 */}
        {selectedResult ? (
          <div className="mt-4 rounded-xl bg-white border border-[#1E3A8A]/20 p-4 sm:p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <div className="text-xs font-medium text-slate-500">
                  {selectedResult.generation.label} ({selectedResult.generation.periodLabel}) ·{' '}
                  {editedCareType === 'inpatient' ? `입원 ${editedCareDays}일` : `통원 ${editedCareDays}일`}
                </div>
                <div className="mt-1 text-2xl font-bold text-[#1E3A8A] tabular-nums">
                  예상 {formatManWon(selectedResult.estimatedPayout)}
                  <span className="ml-2 text-xs font-medium text-slate-500 tabular-nums">
                    ({formatWon(selectedResult.estimatedPayout)})
                  </span>
                </div>
              </div>
              <div className="text-right text-xs text-slate-500 tabular-nums">
                본인부담 {formatWon(editedCosts.patientTotalPaid)} 중{' '}
                {editedCosts.patientTotalPaid > 0
                  ? `${Math.round((selectedResult.estimatedPayout / editedCosts.patientTotalPaid) * 100)}%`
                  : '0%'}{' '}
                보장
              </div>
            </div>

            <div className="mt-3 space-y-1.5">
              <div className="text-xs font-semibold text-slate-700">계산 내역</div>
              {selectedResult.formulaSteps.map((step, idx) => (
                <div key={idx} className="text-xs text-slate-600 tabular-nums">
                  · {step}
                </div>
              ))}
              {selectedResult.notes.map((note, idx) => (
                <p key={idx} className="mt-2 text-xs text-slate-500 leading-relaxed">
                  {note}
                </p>
              ))}
            </div>
          </div>
        ) : (
          <p className="mt-4 text-xs text-slate-600">
            세대를 고르면 자세히 계산합니다. 아래는 세대별 대략 비교입니다.
          </p>
        )}

        {/* 세대별 대략 비교 6개 카드 */}
        <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {allResults.map((item) => {
            const isActive = selectedGeneration === item.generation.id;
            return (
              <button
                key={item.generation.id}
                type="button"
                onClick={() =>
                  onSelectGeneration(isActive ? null : item.generation.id)
                }
                className={`rounded-xl px-2.5 py-2.5 text-center transition-all cursor-pointer border ${
                  isActive
                    ? 'bg-white border-[#1E3A8A] ring-1 ring-[#1E3A8A]'
                    : 'bg-white border-transparent hover:border-slate-300'
                }`}
              >
                <div className="text-[11px] text-slate-500 leading-tight whitespace-nowrap">
                  {item.generation.label}
                </div>
                <div className="mt-1 text-sm font-bold text-slate-900 tabular-nums whitespace-nowrap">
                  {formatManWon(item.estimatedPayout)}
                </div>
              </button>
            );
          })}
        </div>

        {/* 읽은 금액 확인·고치기 토글 */}
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setIsEditorOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A8A] hover:text-[#152B6B] transition-colors cursor-pointer py-1"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>읽은 금액 확인·고치기</span>
            {isEditorOpen ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {isEditorOpen && (
            <div className="mt-3 rounded-xl bg-white border border-slate-200 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800">
                  계산 기준 및 금액 수정 (원 단위)
                </span>
                {isModified && (
                  <button
                    type="button"
                    onClick={onResetOverrides}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>원래 읽은 값으로 되돌리기</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    진료 형태
                  </label>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100">
                    <button
                      type="button"
                      onClick={() => onUpdateOverrides({ careType: 'inpatient' })}
                      className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        editedCareType === 'inpatient'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      입원
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateOverrides({ careType: 'outpatient' })}
                      className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        editedCareType === 'outpatient'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      통원
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="tier-select"
                    className="block text-[11px] font-medium text-slate-500 mb-1"
                  >
                    병원 종별
                  </label>
                  <select
                    id="tier-select"
                    value={editedHospitalTier}
                    onChange={(e) =>
                      onUpdateOverrides({ hospitalTier: e.target.value as HospitalTier })
                    }
                    className="w-full min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800"
                  >
                    <option value="clinic">의원</option>
                    <option value="hospital">병원</option>
                    <option value="general">종합병원</option>
                    <option value="tertiary">상급종합병원</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="days-input"
                    className="block text-[11px] font-medium text-slate-500 mb-1"
                  >
                    {editedCareType === 'inpatient' ? '입원 일수' : '통원 일수'}
                  </label>
                  <input
                    id="days-input"
                    type="number"
                    min={1}
                    max={365}
                    value={editedCareDays}
                    onChange={(e) =>
                      onUpdateOverrides({
                        careDays: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="cost-covered-input"
                    className="block text-[11px] font-medium text-slate-500 mb-1"
                  >
                    급여 본인부담 (원)
                  </label>
                  <input
                    id="cost-covered-input"
                    type="text"
                    inputMode="numeric"
                    value={editedCosts.coveredSelfPay.toLocaleString('ko-KR')}
                    onChange={(e) => handleCostFieldChange('coveredSelfPay', e.target.value)}
                    className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cost-uncovered-input"
                    className="block text-[11px] font-medium text-slate-500 mb-1"
                  >
                    비급여 (원)
                  </label>
                  <input
                    id="cost-uncovered-input"
                    type="text"
                    inputMode="numeric"
                    value={editedCosts.uncoveredSelfPay.toLocaleString('ko-KR')}
                    onChange={(e) => handleCostFieldChange('uncoveredSelfPay', e.target.value)}
                    className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cost-insurance-input"
                    className="block text-[11px] font-medium text-slate-500 mb-1"
                  >
                    건강보험 공단부담금 (원)
                  </label>
                  <input
                    id="cost-insurance-input"
                    type="text"
                    inputMode="numeric"
                    value={editedCosts.insurancePaid.toLocaleString('ko-KR')}
                    onChange={(e) => handleCostFieldChange('insurancePaid', e.target.value)}
                    className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cost-major-uncovered-input"
                    className="block text-[11px] font-medium text-slate-500 mb-1"
                  >
                    3대 비급여(도수·MRI·주사) 포함액 (원)
                  </label>
                  <input
                    id="cost-major-uncovered-input"
                    type="text"
                    inputMode="numeric"
                    value={(editedCosts.majorUncoveredCost ?? 0).toLocaleString('ko-KR')}
                    onChange={(e) => handleCostFieldChange('majorUncoveredCost', e.target.value)}
                    className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 tabular-nums"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editedSevere5th}
                  onChange={(e) =>
                    onUpdateOverrides({ isSevereFor5thGen: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-[#1E3A8A] focus:ring-[#1E3A8A]"
                />
                <span className="text-xs text-slate-700">
                  5세대 실손 기준 중증질환/중증입원 적용 (비급여 70%, 미체크 시 50%)
                </span>
              </label>
            </div>
          )}
        </div>

        <p className="mt-4 text-[11px] text-slate-500 leading-relaxed">
          표준약관 대표값으로 계산한 대략치입니다. 1·2세대는 회사·상품마다 다르고, 실손이 2개
          이상이면 나눠서 지급(비례보상)하며, 올해 이미 받은 보험금(연간 한도·횟수)과 면책 항목은
          반영하지 않았습니다.
        </p>
      </div>
    </section>
  );
};
