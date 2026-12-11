export type CareType = 'inpatient' | 'outpatient';

export type HospitalTier = 'clinic' | 'hospital' | 'general' | 'tertiary';

export type InsuranceGenerationId =
  | 'gen1'
  | 'gen2_early'
  | 'gen2_late'
  | 'gen3'
  | 'gen4'
  | 'gen5';

export interface DiagnosisItem {
  name: string;
  code: string;
  explanation: string;
}

export interface ProcedureItem {
  name: string;
  code: string;
  explanation: string;
}

export interface NotableTreatmentItem {
  title: string;
  detail: string;
}

export interface CostBreakdown {
  totalCost: number; // 병원비 총액 (원)
  insurancePaid: number; // 건강보험 공단부담금 (원)
  coveredSelfPay: number; // 급여 본인부담금 (원)
  uncoveredSelfPay: number; // 비급여 (원)
  patientTotalPaid: number; // 환자가 낸 돈 = 급여 본인부담 + 비급여 (원)
  majorUncoveredCost?: number; // 3대 비급여(도수/MRI/주사) 추정액 (원, 3세대 참고용)
}

export interface InsuranceCheckItem {
  title: string;
  description: string;
  category: 'diagnosis' | 'surgery' | 'indemnity' | 'disability' | 'other';
}

export interface MedicalBriefing {
  isSample?: boolean;
  summaryHeadline: string;
  careType: CareType;
  careDays: number;
  periodStart: string; // YYYY.MM.DD
  periodEnd: string; // YYYY.MM.DD
  hospitalTier: HospitalTier;
  hospitalTierLabel: string; // 의원 | 병원 | 종합병원 | 상급종합병원
  department: string; // 진료과
  diagnoses: DiagnosisItem[];
  procedures: ProcedureItem[];
  notableItems: NotableTreatmentItem[];
  costs: CostBreakdown;
  doctorOpinion: string;
  isSevereFor5thGen: boolean; // 중증질환/중증입원 여부 (5세대 비급여 비율 기준)
  insuranceChecklist: InsuranceCheckItem[];
}

export interface UploadedDocFile {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  base64Data: string;
  previewUrl?: string;
}
