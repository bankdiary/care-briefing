import React, { useState } from 'react';
import type { CostBreakdown } from '../types/briefing';
import { formatManWon, formatWon } from '../utils/insuranceCalculator';

interface CostBreakdownBarProps {
  costs: CostBreakdown;
}

export const CostBreakdownBar: React.FC<CostBreakdownBarProps> = ({ costs }) => {
  const [showExactWon, setShowExactWon] = useState(false);

  const denominator = Math.max(
    costs.totalCost,
    costs.insurancePaid + costs.patientTotalPaid,
    1
  );

  const formatAmount = (value: number) => (showExactWon ? formatWon(value) : formatManWon(value));

  const rows = [
    {
      label: '병원비 총액',
      value: costs.totalCost,
      barColor: 'bg-[#1D358C]',
      textColor: 'text-slate-900 font-bold',
    },
    {
      label: '건강보험이 냄',
      value: costs.insurancePaid,
      barColor: 'bg-[#1D358C]',
      textColor: 'text-slate-900 font-bold',
    },
    {
      label: '급여 본인부담',
      value: costs.coveredSelfPay,
      barColor: 'bg-[#1D358C]',
      textColor: 'text-slate-900 font-bold',
    },
    {
      label: '비급여',
      value: costs.uncoveredSelfPay,
      barColor: 'bg-[#1D358C]',
      textColor: 'text-slate-900 font-bold',
    },
    {
      label: '환자가 낸 돈',
      value: costs.patientTotalPaid,
      barColor: 'bg-[#C2410C]',
      textColor: 'text-[#C2410C] font-bold',
    },
  ];

  return (
    <div className="py-6 border-t border-slate-200/80">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h3 className="text-sm font-semibold text-slate-600">병원비</h3>
        <button
          type="button"
          onClick={() => setShowExactWon((prev) => !prev)}
          className="text-xs font-medium text-slate-500 hover:text-slate-900 underline underline-offset-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {showExactWon ? '만 원 단위로 보기' : '원 단위 정확히 보기'}
        </button>
      </div>

      <div className="space-y-3">
        {rows.map((row) => {
          const pct = row.value > 0 ? Math.max(3, Math.min(100, (row.value / denominator) * 100)) : 0;
          return (
            <div key={row.label} className="grid grid-cols-[96px_1fr_84px] sm:grid-cols-[112px_1fr_104px] items-center gap-3">
              <span className="text-xs sm:text-sm text-slate-700 whitespace-nowrap">
                {row.label}
              </span>
              <div className="h-2.5 w-full rounded-full bg-[#EBEEF7] overflow-hidden">
                <div
                  className={`h-full rounded-full ${row.barColor} transition-all duration-300`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span
                className={`text-right text-xs sm:text-sm tabular-nums whitespace-nowrap ${row.textColor}`}
              >
                {formatAmount(row.value)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
