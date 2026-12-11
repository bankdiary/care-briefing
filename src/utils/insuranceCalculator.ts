import type {
  CareType,
  CostBreakdown,
  HospitalTier,
  InsuranceGenerationId,
} from '../types/briefing';

export interface GenerationMeta {
  id: InsuranceGenerationId;
  label: string;
  periodLabel: string;
  summary: string;
}

export const INSURANCE_GENERATIONS: GenerationMeta[] = [
  {
    id: 'gen1',
    label: '1세대',
    periodLabel: '~09.9',
    summary: '구실손 · 급여/비급여 구분 없이 100% 보장(통원 시 일 5천 원 공제)',
  },
  {
    id: 'gen2_early',
    label: '2세대 초기',
    periodLabel: '09.10~15.8',
    summary: '표준화 실손 · 입원 90% 보장(선택형 기준), 통원 병원급별 1~2만 원 공제',
  },
  {
    id: 'gen2_late',
    label: '2세대 후기',
    periodLabel: '15.9~17.3',
    summary: '선택형Ⅱ 기준 · 입원 급여 90% + 비급여 80% 보장',
  },
  {
    id: 'gen3',
    label: '3세대',
    periodLabel: '17.4~21.6',
    summary: '착한 실손 · 급여 90% + 비급여 80%(3대 비급여 특약 70%) 보장',
  },
  {
    id: 'gen4',
    label: '4세대',
    periodLabel: '21.7~26.5.5',
    summary: '4세대 실손 · 급여 80% + 비급여 70% 보장(통원 급여 1~2만/비급여 3만 최소 공제)',
  },
  {
    id: 'gen5',
    label: '5세대',
    periodLabel: '26.5.6~',
    summary: '5세대 개편안 기준 · 급여 80% + 중증 비급여 70%(일반 비중증 비급여 50%)',
  },
];

export interface GenerationCalculationResult {
  generation: GenerationMeta;
  estimatedPayout: number; // 원
  coveredPayout: number;
  uncoveredPayout: number;
  deductibleApplied: number;
  formulaSteps: string[];
  notes: string[];
}

export function formatManWon(amountWon: number): string {
  if (!Number.isFinite(amountWon) || amountWon <= 0) return '0원';
  if (amountWon < 10000) {
    return `${Math.round(amountWon).toLocaleString('ko-KR')}원`;
  }
  const man = amountWon / 10000;
  // Exact integer or 1 decimal place (like 88.2만 원, 84.6만 원, 1,236만 원)
  const rounded1 = Math.round(man * 10) / 10;
  if (Math.abs(rounded1 - Math.round(rounded1)) < 0.001) {
    return `${Math.round(rounded1).toLocaleString('ko-KR')}만 원`;
  }
  return `${rounded1.toLocaleString('ko-KR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}만 원`;
}

export function formatWon(amountWon: number): string {
  return `${Math.round(Math.max(0, amountWon)).toLocaleString('ko-KR')}원`;
}

/**
 * 진료일(YYYY.MM.DD)로부터 3년 후 청구 마감일 계산
 */
export function calculateClaimDeadline(periodStart: string): {
  visitDateFormatted: string;
  deadlineFormatted: string;
  isExpired: boolean;
} {
  const match = periodStart.match(/(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
  if (!match) {
    return {
      visitDateFormatted: periodStart || '확인 필요',
      deadlineFormatted: '진료일로부터 3년 이내',
      isExpired: false,
    };
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const visitDate = new Date(year, month - 1, day);
  const deadline = new Date(year + 3, month - 1, day);

  const pad = (n: number) => String(n).padStart(2, '0');
  const visitDateFormatted = `${year}.${pad(month)}.${pad(day)}`;
  const deadlineFormatted = `${deadline.getFullYear()}.${pad(deadline.getMonth() + 1)}.${pad(deadline.getDate())}`;

  const now = new Date();
  const isExpired = now.getTime() > deadline.getTime();
  // Keep visitDate referenced cleanly
  void visitDate;

  return { visitDateFormatted, deadlineFormatted, isExpired };
}

/**
 * 가입 연월(YYYY-MM) 또는 날짜(YYYY-MM-DD)로 실손 세대 판별
 */
export function resolveGenerationFromMonth(monthValue: string): InsuranceGenerationId | null {
  if (!monthValue) return null;
  const match = monthValue.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = match[3] ? Number(match[3]) : 15; // 월 중간값 기준
  const ym = year * 100 + month;

  if (ym <= 200909) return 'gen1';
  if (ym <= 201508) return 'gen2_early';
  if (ym <= 201703) return 'gen2_late';
  if (ym <= 202106) return 'gen3';
  if (year < 2026 || (year === 2026 && (month < 5 || (month === 5 && day <= 5)))) {
    return 'gen4';
  }
  return 'gen5';
}

function getTierOutpatientBaseDeductible(tier: HospitalTier): number {
  switch (tier) {
    case 'clinic':
      return 10000;
    case 'hospital':
      return 15000;
    case 'general':
    case 'tertiary':
    default:
      return 20000;
  }
}

export function calculateGenerationPayout(
  genId: InsuranceGenerationId,
  costs: CostBreakdown,
  careType: CareType,
  hospitalTier: HospitalTier,
  careDays: number,
  isSevereFor5thGen: boolean
): GenerationCalculationResult {
  const gen = INSURANCE_GENERATIONS.find((g) => g.id === genId) ?? INSURANCE_GENERATIONS[0];
  const covered = Math.max(0, costs.coveredSelfPay);
  const uncovered = Math.max(0, costs.uncoveredSelfPay);
  const totalSelfPay = covered + uncovered;
  const days = Math.max(1, careDays);
  const majorUncovered = Math.min(uncovered, Math.max(0, costs.majorUncoveredCost ?? 0));
  const normalUncovered = Math.max(0, uncovered - majorUncovered);

  const formulaSteps: string[] = [];
  const notes: string[] = [];

  if (totalSelfPay === 0) {
    return {
      generation: gen,
      estimatedPayout: 0,
      coveredPayout: 0,
      uncoveredPayout: 0,
      deductibleApplied: 0,
      formulaSteps: ['환자 본인부담금(급여+비급여)이 0원입니다.'],
      notes: [],
    };
  }

  if (careType === 'inpatient') {
    // 입원 기준 계산
    switch (genId) {
      case 'gen1': {
        const payout = totalSelfPay;
        formulaSteps.push(`급여 본인부담 ${formatWon(covered)} × 100% = ${formatWon(covered)}`);
        formulaSteps.push(`비급여 ${formatWon(uncovered)} × 100% = ${formatWon(uncovered)}`);
        notes.push('1세대 구실손 표준(100% 보상) 기준이며, 가입 상품에 따라 상급병실료 차액·일부 항목 공제가 있을 수 있습니다.');
        return {
          generation: gen,
          estimatedPayout: payout,
          coveredPayout: covered,
          uncoveredPayout: uncovered,
          deductibleApplied: 0,
          formulaSteps,
          notes,
        };
      }
      case 'gen2_early': {
        const coveredPayout = Math.round(covered * 0.9);
        const uncoveredPayout = Math.round(uncovered * 0.9);
        const payout = coveredPayout + uncoveredPayout;
        formulaSteps.push(`급여 본인부담 ${formatWon(covered)} × 90% = ${formatWon(coveredPayout)}`);
        formulaSteps.push(`비급여 ${formatWon(uncovered)} × 90% = ${formatWon(uncoveredPayout)}`);
        notes.push('선택형(90% 보장) 대표값 기준입니다. 80% 표준형 가입 시 약 10%p 낮아지며, 연간 본인부담 200만 원 초과분은 전액 보상 규정이 있습니다.');
        return {
          generation: gen,
          estimatedPayout: payout,
          coveredPayout,
          uncoveredPayout,
          deductibleApplied: totalSelfPay - payout,
          formulaSteps,
          notes,
        };
      }
      case 'gen2_late': {
        const coveredPayout = Math.round(covered * 0.9);
        const uncoveredPayout = Math.round(uncovered * 0.8);
        const payout = coveredPayout + uncoveredPayout;
        formulaSteps.push(`급여 본인부담 ${formatWon(covered)} × 90% = ${formatWon(coveredPayout)}`);
        formulaSteps.push(`비급여 ${formatWon(uncovered)} × 80% = ${formatWon(uncoveredPayout)}`);
        notes.push('2015.09 이후 선택형Ⅱ 기준(급여 90% · 비급여 80%)입니다.');
        return {
          generation: gen,
          estimatedPayout: payout,
          coveredPayout,
          uncoveredPayout,
          deductibleApplied: totalSelfPay - payout,
          formulaSteps,
          notes,
        };
      }
      case 'gen3': {
        const coveredPayout = Math.round(covered * 0.9);
        const normalUncoveredPayout = Math.round(normalUncovered * 0.8);
        const majorUncoveredPayout =
          majorUncovered > 0 ? Math.max(0, majorUncovered - Math.max(20000, Math.round(majorUncovered * 0.3))) : 0;
        const uncoveredPayout = normalUncoveredPayout + majorUncoveredPayout;
        const payout = coveredPayout + uncoveredPayout;

        formulaSteps.push(`급여 본인부담 ${formatWon(covered)} × 90% = ${formatWon(coveredPayout)}`);
        if (majorUncovered > 0) {
          formulaSteps.push(`일반 비급여 ${formatWon(normalUncovered)} × 80% = ${formatWon(normalUncoveredPayout)}`);
          formulaSteps.push(
            `3대 비급여(도수·MRI·주사) ${formatWon(majorUncovered)} → 공제 후 70% = ${formatWon(majorUncoveredPayout)}`
          );
        } else {
          formulaSteps.push(`비급여 ${formatWon(uncovered)} × 80% = ${formatWon(uncoveredPayout)}`);
        }
        notes.push('3세대 착한실손(급여 90% · 일반 비급여 80%) 기준입니다. 도수치료·비급여 MRI·비급여 주사 특약 항목은 70%(최소 2만 원 공제)가 적용됩니다.');
        return {
          generation: gen,
          estimatedPayout: payout,
          coveredPayout,
          uncoveredPayout,
          deductibleApplied: totalSelfPay - payout,
          formulaSteps,
          notes,
        };
      }
      case 'gen4': {
        const coveredPayout = Math.round(covered * 0.8);
        const uncoveredPayout = Math.round(uncovered * 0.7);
        const payout = coveredPayout + uncoveredPayout;
        formulaSteps.push(`급여 본인부담 ${formatWon(covered)} × 80% = ${formatWon(coveredPayout)}`);
        formulaSteps.push(`비급여 ${formatWon(uncovered)} × 70% = ${formatWon(uncoveredPayout)}`);
        notes.push('4세대 실손(급여 80% · 비급여 70%) 기준입니다. 비급여 수령액에 따라 다음 해 비급여 보험료 할증이 적용될 수 있습니다.');
        return {
          generation: gen,
          estimatedPayout: payout,
          coveredPayout,
          uncoveredPayout,
          deductibleApplied: totalSelfPay - payout,
          formulaSteps,
          notes,
        };
      }
      case 'gen5': {
        const coveredPayout = Math.round(covered * 0.8);
        const uncoveredRate = isSevereFor5thGen ? 0.7 : 0.5;
        const uncoveredPayout = Math.round(uncovered * uncoveredRate);
        const payout = coveredPayout + uncoveredPayout;
        formulaSteps.push(`급여 본인부담 ${formatWon(covered)} × 80% = ${formatWon(coveredPayout)}`);
        formulaSteps.push(
          `비급여 ${formatWon(uncovered)} × ${Math.round(uncoveredRate * 100)}% (${
            isSevereFor5thGen ? '중증 비급여 기준' : '비중증 일반 비급여 기준'
          }) = ${formatWon(uncoveredPayout)}`
        );
        notes.push(
          isSevereFor5thGen
            ? '5세대 개편안 중증(암·뇌·심장·중증입원 등) 비급여 70% 기준을 적용했습니다.'
            : '5세대 개편안 일반(비중증) 비급여 50% 기준을 적용했습니다. 중증질환 해당 시 비급여 70%까지 높아집니다.'
        );
        return {
          generation: gen,
          estimatedPayout: payout,
          coveredPayout,
          uncoveredPayout,
          deductibleApplied: totalSelfPay - payout,
          formulaSteps,
          notes,
        };
      }
    }
  } else {
    // 통원(외래) 기준 계산: 일당 최소 공제금 vs 자기부담률 중 큰 금액 차감
    const tierDeductible = getTierOutpatientBaseDeductible(hospitalTier) * days;

    switch (genId) {
      case 'gen1': {
        const deductible = Math.min(totalSelfPay, 5000 * days);
        const payout = Math.max(0, totalSelfPay - deductible);
        formulaSteps.push(`통원 본인부담 총액 ${formatWon(totalSelfPay)} - 공제(1일 5천원 × ${days}일 = ${formatWon(deductible)})`);
        notes.push('1세대 통원 기준(일 5,000원 공제)이며, 상품별 일일 한도(10만~30만 원)가 적용될 수 있습니다.');
        return {
          generation: gen,
          estimatedPayout: payout,
          coveredPayout: Math.round((payout * covered) / totalSelfPay),
          uncoveredPayout: Math.round((payout * uncovered) / totalSelfPay),
          deductibleApplied: deductible,
          formulaSteps,
          notes,
        };
      }
      case 'gen2_early': {
        const ratioDeductible = Math.round(totalSelfPay * 0.1);
        const deductible = Math.min(totalSelfPay, Math.max(tierDeductible, ratioDeductible));
        const payout = Math.max(0, totalSelfPay - deductible);
        formulaSteps.push(
          `병원급별 최소 공제(${formatWon(tierDeductible)}) vs 10% 공제(${formatWon(ratioDeductible)}) 중 큰 금액 ${formatWon(deductible)} 차감`
        );
        notes.push('2세대 초기 통원은 의원 1만 · 병원 1.5만 · 종합/상급종합 2만 원과 본인부담 10% 중 큰 금액을 공제합니다(통상 1일 25만 원 한도).');
        return {
          generation: gen,
          estimatedPayout: payout,
          coveredPayout: Math.round((payout * covered) / totalSelfPay),
          uncoveredPayout: Math.round((payout * uncovered) / totalSelfPay),
          deductibleApplied: deductible,
          formulaSteps,
          notes,
        };
      }
      case 'gen2_late':
      case 'gen3': {
        const coveredRatioDed = Math.round(covered * 0.1);
        const uncoveredRatioDed = Math.round(uncovered * 0.2);
        const minDed = tierDeductible;
        // 통상 급여 10% + 비급여 20% 합산과 병원급 공제액 중 큰 금액 차감
        const combinedRatioDed = coveredRatioDed + uncoveredRatioDed;
        const deductible = Math.min(totalSelfPay, Math.max(minDed, combinedRatioDed));
        let payout = Math.max(0, totalSelfPay - deductible);

        if (genId === 'gen3' && majorUncovered > 0) {
          const extraMajorCut = Math.round(majorUncovered * 0.1);
          payout = Math.max(0, payout - extraMajorCut);
          formulaSteps.push(`3대 비급여(도수·MRI·주사) 추가 10% 공제(-${formatWon(extraMajorCut)}) 반영`);
        }

        formulaSteps.unshift(
          `병원급별 최소 공제(${formatWon(minDed)}) vs (급여 10% + 비급여 20% = ${formatWon(combinedRatioDed)}) 중 큰 금액 차감`
        );
        notes.push('외래 회당 한도(통상 25만 원, 3대 비급여 연간 한도 별도)를 약관에서 확인해 주세요.');
        return {
          generation: gen,
          estimatedPayout: payout,
          coveredPayout: Math.round((payout * covered) / totalSelfPay),
          uncoveredPayout: Math.round((payout * uncovered) / totalSelfPay),
          deductibleApplied: totalSelfPay - payout,
          formulaSteps,
          notes,
        };
      }
      case 'gen4': {
        const coveredMin = (hospitalTier === 'general' || hospitalTier === 'tertiary' ? 20000 : 10000) * days;
        const coveredDed = covered > 0 ? Math.min(covered, Math.max(coveredMin, Math.round(covered * 0.2))) : 0;
        const uncoveredMin = 30000 * days;
        const uncoveredDed = uncovered > 0 ? Math.min(uncovered, Math.max(uncoveredMin, Math.round(uncovered * 0.3))) : 0;
        const coveredPayout = Math.max(0, covered - coveredDed);
        const uncoveredPayout = Math.max(0, uncovered - uncoveredDed);
        const payout = coveredPayout + uncoveredPayout;

        if (covered > 0) {
          formulaSteps.push(
            `급여 ${formatWon(covered)} - 공제(${formatWon(coveredMin)} vs 20% 중 큰 금액 ${formatWon(coveredDed)}) = ${formatWon(coveredPayout)}`
          );
        }
        if (uncovered > 0) {
          formulaSteps.push(
            `비급여 ${formatWon(uncovered)} - 공제(3만 원 vs 30% 중 큰 금액 ${formatWon(uncoveredDed)}) = ${formatWon(uncoveredPayout)}`
          );
        }
        notes.push('4세대 통원은 급여(1~2만 원 vs 20%)와 비급여(3만 원 vs 30%) 공제를 각각 적용합니다.');
        return {
          generation: gen,
          estimatedPayout: payout,
          coveredPayout,
          uncoveredPayout,
          deductibleApplied: coveredDed + uncoveredDed,
          formulaSteps,
          notes,
        };
      }
      case 'gen5': {
        const coveredMin = (hospitalTier === 'general' || hospitalTier === 'tertiary' ? 20000 : 10000) * days;
        const coveredDed = covered > 0 ? Math.min(covered, Math.max(coveredMin, Math.round(covered * 0.2))) : 0;
        const uncoveredRate = isSevereFor5thGen ? 0.3 : 0.5;
        const uncoveredMin = 30000 * days;
        const uncoveredDed =
          uncovered > 0 ? Math.min(uncovered, Math.max(uncoveredMin, Math.round(uncovered * uncoveredRate))) : 0;
        const coveredPayout = Math.max(0, covered - coveredDed);
        const uncoveredPayout = Math.max(0, uncovered - uncoveredDed);
        const payout = coveredPayout + uncoveredPayout;

        if (covered > 0) {
          formulaSteps.push(`급여 ${formatWon(covered)} - 공제 ${formatWon(coveredDed)} = ${formatWon(coveredPayout)}`);
        }
        if (uncovered > 0) {
          formulaSteps.push(
            `비급여 ${formatWon(uncovered)} - 공제(${isSevereFor5thGen ? '30%' : '50%'} 또는 3만 원 중 큰 금액 ${formatWon(uncoveredDed)}) = ${formatWon(uncoveredPayout)}`
          );
        }
        notes.push('5세대 통원은 비중증 비급여 공제율이 50%(최소 3만 원)로 상향 적용됩니다.');
        return {
          generation: gen,
          estimatedPayout: payout,
          coveredPayout,
          uncoveredPayout,
          deductibleApplied: coveredDed + uncoveredDed,
          formulaSteps,
          notes,
        };
      }
    }
  }
}

export function calculateAllGenerations(
  costs: CostBreakdown,
  careType: CareType,
  hospitalTier: HospitalTier,
  careDays: number,
  isSevereFor5thGen: boolean
): GenerationCalculationResult[] {
  return INSURANCE_GENERATIONS.map((gen) =>
    calculateGenerationPayout(gen.id, costs, careType, hospitalTier, careDays, isSevereFor5thGen)
  );
}
