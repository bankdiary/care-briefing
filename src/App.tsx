/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { AppDownloadBanner } from './components/AppDownloadBanner';
import { BriefingView } from './components/BriefingView';
import { UploadPanel } from './components/UploadPanel';
import { SAMPLE_BRIEFING } from './data/sampleBriefing';
import type {
  CareType,
  CostBreakdown,
  HospitalTier,
  InsuranceGenerationId,
  MedicalBriefing,
  UploadedDocFile,
} from './types/briefing';
import {
  calculateAllGenerations,
  calculateClaimDeadline,
  calculateGenerationPayout,
  formatManWon,
  formatWon,
} from './utils/insuranceCalculator';

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error(`${file.name} 파일을 읽지 못했습니다.`));
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const [files, setFiles] = useState<UploadedDocFile[]>([]);
  const [briefing, setBriefing] = useState<MedicalBriefing>(SAMPLE_BRIEFING);
  const [analyzedFileCount, setAnalyzedFileCount] = useState<number>(0);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Editable calculation overrides (initialized from current briefing)
  const [editedCosts, setEditedCosts] = useState<CostBreakdown>(SAMPLE_BRIEFING.costs);
  const [editedCareType, setEditedCareType] = useState<CareType>(SAMPLE_BRIEFING.careType);
  const [editedHospitalTier, setEditedHospitalTier] = useState<HospitalTier>(
    SAMPLE_BRIEFING.hospitalTier
  );
  const [editedCareDays, setEditedCareDays] = useState<number>(SAMPLE_BRIEFING.careDays);
  const [editedSevere5th, setEditedSevere5th] = useState<boolean>(
    SAMPLE_BRIEFING.isSevereFor5thGen
  );
  const [selectedGeneration, setSelectedGeneration] =
    useState<InsuranceGenerationId | null>(null);

  const [copied, setCopied] = useState(false);

  const syncOverridesFromBriefing = useCallback((next: MedicalBriefing) => {
    setEditedCosts({ ...next.costs });
    setEditedCareType(next.careType);
    setEditedHospitalTier(next.hospitalTier);
    setEditedCareDays(next.careDays);
    setEditedSevere5th(next.isSevereFor5thGen);
  }, []);

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      files.forEach((f) => {
        if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
      });
    };
  }, [files]);

  const handleAddFiles = async (fileList: FileList | File[]) => {
    setErrorMessage(null);
    const incoming = Array.from(fileList);
    if (files.length + incoming.length > 10) {
      setErrorMessage('서류는 한 번에 최대 10장까지 올릴 수 있습니다.');
      return;
    }

    const acceptedTypes = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'image/heic',
      'image/heif',
      'application/pdf',
    ];

    const prepared: UploadedDocFile[] = [];
    for (const rawFile of incoming) {
      const mime = rawFile.type.toLowerCase();
      if (!acceptedTypes.includes(mime)) {
        setErrorMessage(
          `지원하지 않는 파일 형식입니다(${rawFile.name}). 사진(JPG, PNG, WEBP, HEIC) 또는 PDF를 선택해 주세요.`
        );
        return;
      }
      if (rawFile.size > 15 * 1024 * 1024) {
        setErrorMessage(`${rawFile.name} 파일이 15MB를 초과합니다.`);
        return;
      }
      const base64Data = await readFileAsBase64(rawFile);
      const isImage = mime.startsWith('image/');
      prepared.push({
        id: `${rawFile.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: rawFile.name,
        mimeType: mime,
        size: rawFile.size,
        base64Data,
        previewUrl: isImage ? URL.createObjectURL(rawFile) : undefined,
      });
    }

    setFiles((prev) => [...prev, ...prepared]);
  };

  const handleRemoveFile = (id: string) => {
    setFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((f) => f.id !== id);
    });
    setErrorMessage(null);
  };

  const handleClearFiles = () => {
    files.forEach((f) => {
      if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
    });
    setFiles([]);
    setErrorMessage(null);
  };

  const handleAnalyze = async () => {
    if (files.length === 0 || isAnalyzing) return;

    setIsAnalyzing(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          files: files.map((f) => ({
            name: f.name,
            mimeType: f.mimeType,
            data: f.base64Data,
          })),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || '서류 분석에 실패했습니다.');
      }

      const nextBriefing = data as MedicalBriefing;
      setBriefing(nextBriefing);
      setAnalyzedFileCount(files.length);
      syncOverridesFromBriefing(nextBriefing);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : '서류를 읽는 중 오류가 발생했습니다. 다시 시도해 주세요.';
      setErrorMessage(msg);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleRestoreSample = () => {
    setBriefing(SAMPLE_BRIEFING);
    setAnalyzedFileCount(0);
    syncOverridesFromBriefing(SAMPLE_BRIEFING);
    setSelectedGeneration(null);
    setErrorMessage(null);
  };

  const handleUpdateOverrides = (patch: {
    costs?: CostBreakdown;
    careType?: CareType;
    hospitalTier?: HospitalTier;
    careDays?: number;
    isSevereFor5thGen?: boolean;
  }) => {
    if (patch.costs !== undefined) setEditedCosts(patch.costs);
    if (patch.careType !== undefined) setEditedCareType(patch.careType);
    if (patch.hospitalTier !== undefined) setEditedHospitalTier(patch.hospitalTier);
    if (patch.careDays !== undefined) setEditedCareDays(patch.careDays);
    if (patch.isSevereFor5thGen !== undefined) setEditedSevere5th(patch.isSevereFor5thGen);
  };

  const handleCopySummary = async () => {
    const deadline = calculateClaimDeadline(briefing.periodStart);
    const allGens = calculateAllGenerations(
      editedCosts,
      editedCareType,
      editedHospitalTier,
      editedCareDays,
      editedSevere5th
    );
    const selectedCalc = selectedGeneration
      ? calculateGenerationPayout(
          selectedGeneration,
          editedCosts,
          editedCareType,
          editedHospitalTier,
          editedCareDays,
          editedSevere5th
        )
      : null;

    const lines: string[] = [
      `[진료서류 브리핑${briefing.isSample ? ' · 예시' : ''}]`,
      briefing.summaryHeadline,
      `구분: ${editedCareType === 'inpatient' ? `입원 ${editedCareDays}일` : `통원 ${editedCareDays}일`} | 기간: ${briefing.periodStart}~${briefing.periodEnd} | ${briefing.hospitalTierLabel} · ${briefing.department}`,
      '',
      '[질병 및 치료]',
      ...briefing.diagnoses.map(
        (d) => `- 상병: ${d.name}${d.code ? ` (${d.code})` : ''} — ${d.explanation}`
      ),
      ...briefing.procedures.map(
        (p) => `- 수술·시술: ${p.name}${p.code ? ` (${p.code})` : ''} — ${p.explanation}`
      ),
      ...briefing.notableItems.map((n) => `- 주요 치료·검사: ${n.title} (${n.detail})`),
      '',
      '[병원비 내역]',
      `- 병원비 총액: ${formatWon(editedCosts.totalCost)} (${formatManWon(editedCosts.totalCost)})`,
      `- 건강보험 공단부담: ${formatWon(editedCosts.insurancePaid)}`,
      `- 급여 본인부담: ${formatWon(editedCosts.coveredSelfPay)}`,
      `- 비급여: ${formatWon(editedCosts.uncoveredSelfPay)}`,
      `- 환자가 낸 돈: ${formatWon(editedCosts.patientTotalPaid)} (${formatManWon(editedCosts.patientTotalPaid)})`,
      '',
      `[실손 예상 보험금] (청구 가능 기한: ${deadline.deadlineFormatted}까지)`,
      selectedCalc
        ? `- 선택 세대(${selectedCalc.generation.label}): 약 ${formatManWon(selectedCalc.estimatedPayout)} (${formatWon(selectedCalc.estimatedPayout)})`
        : allGens
            .map((g) => `- ${g.generation.label}: 약 ${formatManWon(g.estimatedPayout)}`)
            .join('\n'),
      '',
      '[확인해 볼 보험 담보]',
      ...briefing.insuranceChecklist.map((c) => `- ${c.title}: ${c.description}`),
    ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setErrorMessage('클립보드 복사에 실패했습니다.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6FA] text-slate-900">
      {/* Clean 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 h-14">
          <a
            href="#top"
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            진료서류 브리핑
          </a>

          <nav
            aria-label="주요 섹션 이동"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#upload-section"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              서류 올리기
            </a>
            <a
              href="#summary-section"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              질병·치료 요약
            </a>
            <a
              href="#indemnity-section"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              실손 계산
            </a>
            <a
              href="#checklist-section"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              확인할 보험
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#172E6E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>요약 복사됨</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>요약 복사</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-6xl px-4 sm:px-6 py-7 sm:py-10">
        {/* 뱅크다이어리 전문가앱 다운로드 탭 */}
        <AppDownloadBanner />

        {/* Page Intro Header */}
        <div className="max-w-2xl mb-7 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
            진료서류 브리핑
          </h1>
          <p className="mt-2 text-sm sm:text-[15px] text-slate-600 leading-relaxed">
            진단서나 진료비 세부내역서를 찍어 올리면, 어떤 병으로 며칠 치료했는지, 병원비가
            얼마였는지, 무슨 수술이었는지 한눈에 정리해 드립니다.
          </p>
        </div>

        {/* Desktop 2-Column Workspace / Mobile Single Column */}
        <div className="flex flex-col lg:flex-row lg:items-start gap-6 lg:gap-8">
          {/* Left Sticky Upload Column */}
          <aside className="w-full lg:w-[370px] xl:w-[390px] lg:sticky lg:top-20 shrink-0 space-y-4">
            <UploadPanel
              files={files}
              isAnalyzing={isAnalyzing}
              errorMessage={errorMessage}
              isShowingSample={Boolean(briefing.isSample)}
              onAddFiles={handleAddFiles}
              onRemoveFile={handleRemoveFile}
              onClearFiles={handleClearFiles}
              onAnalyze={handleAnalyze}
              onRestoreSample={handleRestoreSample}
            />

            <div className="hidden lg:block rounded-2xl bg-white/80 border border-slate-200/70 p-5 text-xs text-slate-600 space-y-2 leading-relaxed">
              <div className="font-semibold text-slate-800">함께 올리면 더 정확합니다</div>
              <p>
                · <strong className="font-semibold text-slate-700">진료비 계산서·영수증</strong>으로
                총액·급여·비급여를 확인하고,
              </p>
              <p>
                · <strong className="font-semibold text-slate-700">진료비 세부내역서</strong>로
                수술·MRI·주사·비급여 항목을 뽑아내며,
              </p>
              <p>
                · <strong className="font-semibold text-slate-700">진단서·소견서</strong>로
                상병코드와 향후 치료 의견을 연결합니다.
              </p>
            </div>
          </aside>

          {/* Right Briefing & Calculator Canvas */}
          <div className="flex-1 min-w-0">
            <BriefingView
              briefing={briefing}
              analyzedFileCount={analyzedFileCount}
              isAnalyzing={isAnalyzing}
              editedCosts={editedCosts}
              editedCareType={editedCareType}
              editedHospitalTier={editedHospitalTier}
              editedCareDays={editedCareDays}
              editedSevere5th={editedSevere5th}
              selectedGeneration={selectedGeneration}
              copied={copied}
              onSelectGeneration={setSelectedGeneration}
              onUpdateOverrides={handleUpdateOverrides}
              onResetOverrides={() => syncOverridesFromBriefing(briefing)}
              onCopySummary={handleCopySummary}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
