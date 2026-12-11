import type { MedicalBriefing } from '../types/briefing';

export const SAMPLE_BRIEFING: MedicalBriefing = {
  isSample: true,
  summaryHeadline:
    '뇌경색으로 종합병원에 14일 입원해 막힌 뇌혈관을 뚫는 혈전제거술을 받았고, 병원비는 총 1,236만 원 중 환자가 약 98만 원을 냈습니다.',
  careType: 'inpatient',
  careDays: 14,
  periodStart: '2026.03.02',
  periodEnd: '2026.03.15',
  hospitalTier: 'general',
  hospitalTierLabel: '종합병원',
  department: '신경과',
  diagnoses: [
    {
      name: '중대뇌동맥의 폐쇄에 의한 뇌경색증',
      code: 'I63.5',
      explanation: '뇌로 가는 큰 혈관이 피떡(혈전)으로 막혀 뇌 일부가 손상된 병입니다.',
    },
  ],
  procedures: [
    {
      name: '경피적 뇌혈관 혈전제거술',
      code: 'M6640',
      explanation:
        '허벅지 혈관으로 가는 관을 넣어 뇌혈관을 막은 피떡을 빼내는 시술입니다. 머리를 열지 않습니다.',
    },
  ],
  notableItems: [
    {
      title: '뇌 MRI·MRA',
      detail: '뇌 손상 범위와 막힌 혈관을 확인하는 검사',
    },
    {
      title: '중환자실 3일',
      detail: '시술 직후 집중 관찰',
    },
  ],
  costs: {
    totalCost: 12360000,
    insurancePaid: 11380000,
    coveredSelfPay: 620000,
    uncoveredSelfPay: 360000,
    patientTotalPaid: 980000,
    majorUncoveredCost: 0,
  },
  doctorOpinion: '왼쪽 팔다리 힘 빠짐이 남아 있어 재활치료가 필요하다는 소견입니다.',
  isSevereFor5thGen: true,
  insuranceChecklist: [
    {
      title: '뇌혈관·뇌졸중 진단비',
      description:
        '상병코드 I63(뇌경색)이 있어 가입한 진단비 범위를 확인해 보세요. 뇌출혈 진단비만으로는 해당하지 않습니다.',
      category: 'diagnosis',
    },
    {
      title: '수술비·혈전용해/혈관중재 치료비',
      description: '혈전제거술은 수술비나 혈관중재술 담보에 해당할 수 있습니다.',
      category: 'surgery',
    },
    {
      title: '실손 · 입원일당',
      description: '입원 14일과 본인부담·비급여가 있어 청구할 수 있습니다.',
      category: 'indemnity',
    },
  ],
};
